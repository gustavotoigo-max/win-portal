import crypto from "node:crypto";

// Mantem o nome antigo (WinPortal) de proposito: as licencas ja emitidas sao
// assinadas com este app_id, e os aplicativos validam exatamente este valor.
const DEFAULT_APP_ID = "com.winportal.windowssoftware";
const DEFAULT_FEATURES = ["core"];

function serverSecret() {
  const secret = process.env.LICENSE_HMAC_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    // Nao lanca erro: as chaves ja emitidas foram gravadas com o segredo em uso, e
    // falhar aqui derrubaria todas as ativacoes. Fica o aviso no log da Vercel.
    console.error("LICENSE_HMAC_SECRET nao configurado: usando o segredo de desenvolvimento.");
  }
  return secret || "dev-only-secret";
}

function encryptionKey() {
  const source = process.env.LICENSE_ENCRYPTION_KEY || serverSecret();
  return crypto.createHash("sha256").update(source).digest();
}

export function licenseKeyHash(licenseKey) {
  return crypto
    .createHmac("sha256", serverSecret())
    .update(String(licenseKey).trim().toUpperCase())
    .digest("hex");
}

export function encryptLicenseKey(licenseKey) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(licenseKey, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${ciphertext.toString("base64")}`;
}

export function decryptLicenseKey(payload) {
  if (!payload) return null;
  const [ivText, tagText, ciphertextText] = payload.split(".");
  if (!ivText || !tagText || !ciphertextText) return null;

  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(ivText, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagText, "base64"));
    const clear = Buffer.concat([
      decipher.update(Buffer.from(ciphertextText, "base64")),
      decipher.final()
    ]);
    return clear.toString("utf8");
  } catch {
    return null;
  }
}

export function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }

  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function privateKeyObject() {
  const pem = process.env.LICENSE_ED25519_PRIVATE_KEY_PEM?.replaceAll("\\n", "\n");
  if (pem) return crypto.createPrivateKey(pem);

  const base64 = process.env.LICENSE_ED25519_PRIVATE_KEY_BASE64;
  if (base64) {
    return crypto.createPrivateKey({
      key: Buffer.from(base64, "base64"),
      format: "der",
      type: "pkcs8"
    });
  }

  return null;
}

export function signLicensePayload(license) {
  const key = privateKeyObject();
  if (!key) return null;

  return crypto.sign(null, Buffer.from(canonicalJson(license), "utf8"), key).toString("base64");
}

// O driver do Neon devolve timestamptz como Date. A assinatura usa canonicalJson,
// que serializaria um Date como "{}", enquanto a resposta HTTP o envia como texto
// ISO; os aplicativos verificam o texto e recusariam a assinatura. Por isso todas
// as datas do payload viram texto ISO antes de assinar.
function isoOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

const DIAS_OFFLINE_PADRAO = 30;

/**
 * Ate quando a licenca vale no computador sem conferir no site: o menor entre
 * (agora + prazo offline) e o fim da compra. Sem offline permitido, vale so agora.
 * Com internet o programa renova sozinho a cada abertura.
 */
export function validadeLocal(license, now = new Date()) {
  const bruto = Number(license.offline_max_days);
  const dias = Number.isFinite(bruto) && license.offline_max_days !== null ? Math.max(0, bruto) : DIAS_OFFLINE_PADRAO;
  const permitido = license.offline_allowed ?? true;
  let limite = new Date(now.getTime() + (permitido ? dias : 0) * 86400000);
  if (license.expires_at) {
    const fim = new Date(license.expires_at);
    if (!Number.isNaN(fim.getTime()) && fim < limite) limite = fim;
  }
  return limite;
}

export function buildLicensePayload({
  license,
  activation,
  email,
  machineId,
  product,
  softwareVersion,
  now = new Date()
}) {
  const validationUtc = now.toISOString();
  const expiresAtUtc = isoOrNull(license.expires_at);

  return {
    license_id: license.id,
    activation_id: activation.id,
    app_id: license.app_id || process.env.LICENSE_APP_ID || DEFAULT_APP_ID,
    product_id: license.product_id || product?.id || null,
    software: product?.aliases?.[0] || product?.name || null,
    email,
    license_key_sha256: license.license_key_hash,
    machine_id: machineId,
    software_version: softwareVersion,
    issued_at_utc: isoOrNull(license.created_at) || validationUtc,
    expires_at_utc: expiresAtUtc,
    last_validation_utc: validationUtc,
    last_server_validation_utc: validationUtc,
    status: "ACTIVE",
    revoked: license.status === "revoked" || license.status === "blocked",
    revoked_at_utc: isoOrNull(license.revoked_at),
    offline_allowed: license.offline_allowed ?? true,
    offline_max_days: license.offline_max_days ?? DIAS_OFFLINE_PADRAO,
    features: license.features || DEFAULT_FEATURES,
    // Campos novos (programas a partir de 18/12/2026). Os antigos ignoram e
    // continuam conferindo a assinatura do objeto inteiro normalmente.
    server_time_utc: validationUtc,
    valid_until_utc: validadeLocal(license, now).toISOString()
  };
}

export function successResponse(license) {
  return {
    ok: true,
    status: "ACTIVE",
    message: "Licenca valida.",
    license,
    signature: signLicensePayload(license)
  };
}

export function errorResponse(code, message, status = "DENIED") {
  return {
    ok: false,
    status,
    code,
    message
  };
}
