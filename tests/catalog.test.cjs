const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

// Compila os módulos com os aliases do Next e substitui apenas serviços externos.
// Nenhum teste acessa o Neon ou envia e-mails.
function loadModule(entry, mocks = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(root, file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const loaded = { exports: {} };
    cache.set(absolute, loaded);
    const localRequire = createRequire(absolute);
    const requireModule = (specifier) => {
      if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
      if (specifier === "server-only") return {};
      if (specifier.startsWith("@/")) {
        const target = specifier.slice(2);
        return load(fs.existsSync(path.join(root, `${target}.js`)) ? `${target}.js` : `${target}.jsx`);
      }
      return localRequire(specifier);
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
    });
    new Function("require", "module", "exports", outputText)(requireModule, loaded, loaded.exports);
    return loaded.exports;
  }
  return load(entry);
}

// Identificadores publicados antes da remoção: fazem parte das licenças e releases.
const legacy = [
  ["image-analyzer", "IMAGEANALYZER", "ImageAnalyzer.exe"],
  ["pdf-analyzer", "PDFANALYZER", "PDFAnalyzer.exe"],
  ["firebird-analyzer", "FIREBIRDANALYZER", "FirebirdAnalyzer.exe"],
  ["mysql-analyzer", "MYSQLANALYZER", "MySQLAnalyzer.exe"],
  ["sector-dbfb-repair", "SECTORDBFBREPAIR", "SectorDBRepair.exe"],
  ["dwg-cleaner", "DWGCLEANER", "DWGCleaner.exe"],
  ["rename-folder", "RENAMEFOLDER", "RenameFolder.exe"],
  ["mdb-integrity", "MDBINTEGRITY", "MDBIntegrity.exe"],
  ["empty-folder-cleaner", "EMPTYFOLDERCLEANER", "EmptyFolders.exe"],
  ["complete-solution", "SOLUCAOCOMPLETA", "SolucaoCompleta.exe"]
];

// Softwares padronizados (16/12/2026): licença pela conta do site, página genérica com tela do programa.
const padronizados = [
  ["nexodvr", "NexoDVR.exe"], ["nexovideo", "NexoVideo.exe"], ["supercopy", "SuperCopy.exe"],
  ["hexcompare", "HexCompare.exe"], ["gerador-de-listagem", "GeradorListagem.exe"], ["driveflow", "DriveFlow.exe"]
];

test("catálogo preserva os contratos dos dez softwares e os dois produtos atuais", () => {
  const { products, getProductOrNull, getProductBySoftware, productPath } = loadModule("lib/products.js");
  assert.equal(products.length, 18);
  assert.equal(new Set(products.map((product) => product.id)).size, 18);
  assert.equal(new Set(products.map((product) => product.orderPrefix)).size, 18);
  for (const [id, asset] of padronizados) {
    const product = getProductOrNull(id);
    assert.equal(product.server, true, id);
    assert.equal(product.releaseAsset, asset);
    assert.equal(productPath(id), `/pt/solucoes/${id}`);
    assert.equal(getProductBySoftware(asset.replace(/\.exe$/, ""))?.id, id);
  }
  for (const [id, prefix, asset] of legacy) {
    const product = getProductOrNull(id);
    assert.equal(product.orderPrefix, prefix);
    assert.equal(product.releaseAsset, asset);
    assert.ok(!product.server);
    assert.equal(productPath(id), `/pt/solucoes/${id}`);
    for (const alias of [id, product.name, prefix, ...product.aliases]) {
      assert.equal(getProductBySoftware(alias)?.id, id);
    }
  }
  for (const id of ["fbrecovery", "sqlrecovery"]) {
    assert.equal(getProductOrNull(id).server, true);
    assert.equal(productPath(id), `/pt/${id}`);
  }
  assert.equal(getProductOrNull("inexistente"), null);
  assert.equal(getProductBySoftware("inexistente"), null);
});

test("todas as páginas têm conteúdo, ícone e uma categoria acessível", () => {
  const { getAllProductPages, getProductPagesByCategory } = loadModule("lib/product-pages.js");
  const pages = getAllProductPages();
  const groups = getProductPagesByCategory();
  assert.equal(pages.length, 18);
  assert.equal(groups.length, 4);
  assert.equal(groups.flatMap((group) => group.products).length, pages.length);
  for (const page of pages) {
    assert.ok(page.description && page.features.length && page.useCases.length, page.id);
    assert.ok(fs.existsSync(path.join(root, "public", page.iconImage)), page.id);
    assert.equal(page.downloadUrl, `/api/download/${page.id}`);
    assert.ok(page.installerName.endsWith("-Setup.exe"));
    if (!page.server) assert.ok(page.included.some((item) => item.includes("e-mail e chave")));
    else assert.ok(page.included.every((item) => !item.includes("e-mail e chave")));
  }
  for (const [id] of padronizados) {
    const page = pages.find((item) => item.id === id);
    assert.ok(page.screenshot && fs.existsSync(path.join(root, "public", page.screenshot)), id);
  }
});

test("os seis softwares padronizados recebem atualização pelo site", () => {
  const { getUpdatableApp } = loadModule("lib/app-updates.js", {
    "@/lib/license-crypto": {}, "@/lib/github-releases": {}
  });
  for (const [id, asset] of padronizados) {
    const app = getUpdatableApp(asset.replace(/\.exe$/, ""));
    assert.equal(app?.tagPrefix, `${id}-v`, id);
  }
  assert.equal(getUpdatableApp("NexoDVR").installerOnly, true);
  assert.ok(!getUpdatableApp("ImageAnalyzer").installerOnly);
  const sql = fs.readFileSync(path.join(root, "neon/migrations/20261216_softwares_padronizados.sql"), "utf8");
  for (const [id] of padronizados) assert.ok(sql.includes(`('${id}',`), id);
});

test("vitrine, páginas, compra e ADM compartilham o preço salvo", async () => {
  const prices = loadModule("lib/prices.js", {
    "@/lib/neon/database": {
      isDatabaseConfigured: () => true,
      query: async () => [{ product_id: "image-analyzer", price_cents: 45678 }]
    }
  });
  const page = await prices.getPricedProductPage("image-analyzer");
  const catalog = await prices.getCatalogWithPrices();
  const groups = await prices.getPricedProductPagesByCategory();
  const card = groups.flatMap((group) => group.products).find((product) => product.id === page.id);
  assert.equal(page.price, 456.78);
  assert.equal(card.price, page.price);
  assert.equal(catalog.find((product) => product.id === page.id).priceCents, 45678);
  assert.equal((await prices.getPricedProduct({ id: page.id })).price, page.price);
  assert.equal(catalog.length, 18);
  // sem valor no banco: preço padrão do catálogo; FbRecovery sem preço padrão continua "sem preço"
  assert.equal(catalog.find((product) => product.id === "pdf-analyzer").priceCents, 35000);
  assert.equal((await prices.getPricedProductPage("pdf-analyzer")).price, 350);
  assert.equal(catalog.find((product) => product.id === "fbrecovery").priceCents, null);
});

test("ADM oferece todos os produtos, limite de computadores e validade", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { default: Form } = loadModule("components/admin/AdminCreateLicenseForm.jsx", {
    "next/navigation": { useRouter: () => ({ refresh() {} }) }
  });
  const html = renderToStaticMarkup(React.createElement(Form));
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery", ...padronizados.map(([id]) => id)]) {
    assert.ok(html.includes(`value="${id}"`), id);
  }
  for (const id of ["license-machines", "license-validity-amount", "license-validity-unit"]) {
    assert.ok(html.includes(`id="${id}"`));
  }
});

test("e-mails orientam chave nos softwares antigos e navegador nos atuais", () => {
  const { purchaseEmail } = loadModule("lib/email/templates.js");
  const { getProductPage } = loadModule("lib/product-pages.js");
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery", ...padronizados.map(([id]) => id)]) {
    const product = getProductPage(id);
    const email = purchaseEmail({
      base: "https://example.com", email: "cliente@example.com", orderNumber: "TESTE",
      product, licenseKey: "WIN-TESTE-TESTE-TESTE-TESTE", downloadUrl: "https://example.com/download", productUrl: "https://example.com/produto"
    });
    if (product.server) {
      assert.ok(!email.html.includes("WIN-TESTE"));
      assert.ok(email.text.includes("entre pelo navegador"));
    } else {
      assert.ok(email.html.includes("WIN-TESTE"));
      assert.ok(email.text.includes("WIN-TESTE"));
      assert.ok(!email.html.includes("Não há chave para digitar"));
    }
  }
});

test("emissão manual respeita produto, computadores e prazo; rejeita produto inválido", async () => {
  const issued = [];
  const emails = [];
  let admin = { isAuthenticated: true, isAdmin: true };
  const { POST } = loadModule("app/api/admin/licenses/create/route.js", {
    "@/lib/admin-auth": { getAdminContext: async () => admin },
    "@/lib/neon/database": { queryOne: async () => ({ user_id: "cliente-teste" }) },
    "@/lib/licenses/issue": {
      issueLicense: async (input) => {
        issued.push(input);
        return { order: { order_number: "TESTE" }, license: { id: "teste" }, licenseKey: "WIN-TESTE" };
      },
      recordLicenseEvent: async () => {}
    },
    "@/lib/email/send-email": {
      siteUrl: () => "https://example.com",
      sendEmail: async (email) => { emails.push(email); return { ok: true }; }
    }
  });
  const request = (productId, validityAmount = 3) => new Request("https://example.com/api/admin/licenses/create", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "CLIENTE@example.com", productId, maxMachines: 4, validityAmount, validityUnit: "days" })
  });
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery"]) {
    const before = Date.now();
    const response = await POST(request(id));
    assert.equal(response.status, 200);
    const input = issued.at(-1);
    assert.equal(input.product.id, id);
    assert.equal(input.maxMachines, 4);
    assert.equal(input.customerEmail, "cliente@example.com");
    assert.ok(Math.abs(new Date(input.expiresAt).getTime() - before - 3 * 86400000) < 5000);
    assert.equal(emails.at(-1).html.includes("WIN-TESTE"), !input.product.server);
  }
  assert.equal((await POST(request("image-analyzer", null))).status, 200);
  assert.equal(issued.at(-1).expiresAt, null);
  const count = issued.length;
  assert.equal((await POST(request("inexistente"))).status, 400);
  assert.equal((await POST(request(undefined))).status, 400);
  admin = { isAuthenticated: false, isAdmin: false };
  assert.equal((await POST(request("image-analyzer"))).status, 401);
  admin = { isAuthenticated: true, isAdmin: false };
  assert.equal((await POST(request("image-analyzer"))).status, 403);
  assert.equal(issued.length, count);
});

const couponRows = {
  GRATIS100: { id: "c100", code: "GRATIS100", percent_off: 100, product_id: null, license_days: 30, max_machines: 2 },
  METADE50: { id: "c50", code: "METADE50", percent_off: 50, product_id: null, license_days: null, max_machines: 1 }
};

// Banco simulado: só conhece os cupons acima (nada de cupom fixo no código).
function couponDatabase() {
  return {
    query: async () => [],
    queryOne: async (sql, params) => {
      if (sql.includes("from public.coupon_redemptions where")) return null;
      return couponRows[params[0]] || null;
    }
  };
}

test("só cupom cadastrado no banco vale: não existe cupom fixo no código", async () => {
  const coupons = loadModule("lib/coupons.js", { "@/lib/neon/database": couponDatabase() });
  const { products } = loadModule("lib/products.js");
  for (const product of products) {
    assert.equal(await coupons.findCoupon("COMPREAQUI", product.id), null, product.id);
    const free = await coupons.findCoupon(" gratis100 ", product.id);
    assert.equal(coupons.quoteOrder({ ...product, price: product.price || 500 }, free).total, 0, product.id);
    const half = await coupons.findCoupon("METADE50", product.id);
    assert.equal(coupons.quoteOrder({ price: 500 }, half).total, 25000);
  }
  assert.equal(await coupons.findCoupon("", "image-analyzer"), null);
});

test("compra emite licença só com cupom cadastrado que zere o total", async () => {
  const issued = [];
  const { POST } = loadModule("app/api/compra/route.js", {
    "@/lib/neon/database": { ...couponDatabase(), isDatabaseConfigured: () => true },
    "@/lib/session": { getCurrentUser: async () => ({ id: "u1", email: "Cliente@Example.com" }), ensureProfile: async () => {} },
    "@/lib/prices": { getPricedProduct: async (product) => product && { ...product, price: product.price || 500 } },
    "@/lib/product-pages": { getProductPage: () => ({ downloadUrl: "/api/download/x" }) },
    "@/lib/licenses/issue": {
      issueLicense: async (input) => {
        issued.push(input);
        return { order: { order_number: "PED-1" }, license: { id: "l1" }, licenseKey: "WIN-TESTE" };
      },
      recordLicenseEvent: async () => {}
    },
    "@/lib/email/license-email-template": { buildLicenseEmail: () => ({ subject: "s", html: "h" }) },
    "@/lib/email/send-email": { sendEmail: async () => ({ ok: true }) }
  });
  const buy = (coupon) => POST(new Request("https://example.com/api/compra", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ productId: "image-analyzer", coupon })
  }));

  assert.equal((await buy("")).status, 400);
  assert.equal((await buy("COMPREAQUI")).status, 400);
  assert.equal((await buy("METADE50")).status, 402);
  assert.equal(issued.length, 0);

  const response = await buy("gratis100");
  assert.equal(response.status, 200);
  assert.equal(issued.length, 1);
  assert.equal(issued[0].order.couponCode, "GRATIS100");
  assert.equal(issued[0].order.amount, 0);
  assert.equal(issued[0].maxMachines, 2);
  assert.ok(issued[0].expiresAt);
});

test("rotas de pagamento online ficam desligadas: não emitem licença sem cupom", async () => {
  delete process.env.PAGAMENTO_ONLINE_ATIVO;
  const stripe = { "@/lib/stripe": { getStripe: () => { throw new Error("não deveria chamar o Stripe"); } } };
  for (const file of ["app/api/checkout/route.js", "app/api/stripe/webhook/route.js"]) {
    const { POST } = loadModule(file, { ...stripe, "@/lib/neon/database": { queryOne: async () => { throw new Error("sem banco"); } } });
    const response = await POST(new Request("https://example.com/x", { method: "POST", body: "" }));
    assert.equal(response.status, 410, file);
  }
});

test("ADM edita cupom sem deixar o limite abaixo dos usos já feitos", async () => {
  const updates = [];
  const { PATCH } = loadModule("app/api/admin/coupons/route.js", {
    "@/lib/admin-auth": { getAdminContext: async () => ({ isAuthenticated: true, isAdmin: true }) },
    "@/lib/neon/database": {
      queryOne: async (sql) => (sql.includes("select uses") ? { uses: 3 } : { id: "c1" }),
      query: async (sql, params) => { updates.push(params); return []; }
    }
  });
  const edit = (changes) => PATCH(new Request("https://example.com/api/admin/coupons", {
    method: "PATCH", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "c1", edit: { percentOff: 100, maxMachines: 1, ...changes } })
  }));
  assert.equal((await edit({ maxUses: 2 })).status, 400);
  assert.equal((await edit({ percentOff: 0 })).status, 400);
  assert.equal((await edit({ validUntil: "2000-01-01" })).status, 400);
  assert.equal(updates.length, 0);
  assert.equal((await edit({ maxUses: 10, licenseDays: 15, note: "testadores" })).status, 200);
  assert.deepEqual(updates[0], ["c1", 100, null, 10, 15, 1, "testadores"]);
});

test("programa em pasta recebe manifesto só com o instalador", async () => {
  const asset = (name) => ({ name, browser_download_url: `https://example.com/${name}`, size: 10, digest: `sha256:${"a".repeat(64)}` });
  let pedidos;
  const { buildUpdateManifest, getUpdatableApp } = loadModule("lib/app-updates.js", {
    "@/lib/license-crypto": { canonicalJson: (v) => JSON.stringify(v), signLicensePayload: () => "assinatura" },
    "@/lib/github-releases": {
      findLatestRelease: async (_prefixo, nomes) => {
        pedidos = nomes;
        return { version: "1.0.1", publishedAt: null, releaseUrl: "https://n", assets: Object.fromEntries(nomes.map((n) => [n, asset(n)])) };
      }
    }
  });
  const pasta = await buildUpdateManifest(getUpdatableApp("NexoDVR"));
  assert.deepEqual(pedidos, ["NexoDVR-Setup.exe"]);
  assert.equal(pasta.manifest.latest.version, "1.0.1");
  assert.equal(pasta.manifest.latest.portable, null);
  assert.equal(pasta.manifest.latest.installer.name, "NexoDVR-Setup.exe");
  const avulso = await buildUpdateManifest(getUpdatableApp("ImageAnalyzer"));
  assert.deepEqual(pedidos, ["ImageAnalyzer.exe", "ImageAnalyzer-Setup.exe"]);
  assert.equal(avulso.manifest.latest.portable.name, "ImageAnalyzer.exe");
});
