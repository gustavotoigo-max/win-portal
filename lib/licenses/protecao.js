import { query, queryOne } from "@/lib/neon/database";

// Regras de protecao da licenca por computador (ver docs/CONTRATO-ATIVACAO.md).
// Todas usam tabelas que ja existem (validation_logs, license_events, activations):
// nenhuma migracao e necessaria.

// Contra tentativa de chaves: recusas em /api/ativar por IP numa janela curta.
export const LIMITE_RECUSAS_POR_IP = 10;
export const JANELA_RECUSAS_MINUTOS = 15;

// Quantas vezes o proprio cliente pode desvincular computadores de uma licenca
// em 30 dias (o ADM nao tem limite).
export const LIMITE_DESVINCULAR_30_DIAS = 3;
export const NOTA_DESVINCULAR_CLIENTE = "released by customer";

// Alertas no ADM.
export const ALERTA_IPS_7_DIAS = 5;

export function requestIp(request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

/** Componentes da maquina enviados pelos programas novos (hashes SHA-256, nunca o valor bruto). */
export function componentesValidos(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const limpos = {};
  for (const nome of ["guid", "board", "disk"]) {
    const v = value[nome];
    if (typeof v === "string" && /^[0-9a-f]{64}$/i.test(v)) limpos[nome] = v.toLowerCase();
  }
  return Object.keys(limpos).length ? limpos : null;
}

/**
 * A ativacao salva e este computador sao o mesmo? Vale quando:
 * - o machine_id e igual; ou
 * - a ativacao ainda e do formato antigo (sem pecas salvas) e o programa novo manda o
 *   machine_id antigo (so MachineGuid) igual ao salvo; ou
 * - pelo menos 2 das 3 pecas (MachineGuid, placa-mae, disco) batem e a placa-mae nao
 *   mudou. Trocar o disco ou reinstalar o Windows mantem a licenca; um clone do disco
 *   em outro computador (MachineGuid e disco iguais, placa diferente) nao passa.
 */
export function mesmoComputador(activation, { machineId, legacyMachineId, components }) {
  if (!activation) return false;
  if (activation.machine_id === machineId) return true;
  const salvos = componentesValidos(activation.system_info?.machine_components);
  if (!salvos) return Boolean(legacyMachineId) && activation.machine_id === legacyMachineId;
  if (!components) return false;
  if (salvos.board && components.board && salvos.board !== components.board) return false;
  let iguais = 0;
  for (const nome of Object.keys(components)) {
    if (salvos[nome] && salvos[nome] === components[nome]) iguais += 1;
  }
  return iguais >= 2;
}

export async function recusasRecentes(ip) {
  if (!ip) return 0;
  const row = await queryOne(
    `select count(*)::int as total
     from public.validation_logs
     where ip_address = $1 and result = 'DENIED'
       and created_at > now() - make_interval(mins => $2::int)`,
    [ip, JANELA_RECUSAS_MINUTOS]
  );
  return row?.total || 0;
}

export async function registrarRecusa({ request, code, email, machineId, licenseId = null, softwareVersion = null }) {
  try {
    await query(
      `insert into public.validation_logs (
         license_id, email, machine_id, software_version, ip_address, user_agent, result, code
       ) values ($1, $2, $3, $4, $5, $6, 'DENIED', $7)`,
      [
        licenseId,
        email || null,
        machineId || null,
        softwareVersion || null,
        requestIp(request),
        request.headers.get("user-agent"),
        code
      ]
    );
  } catch (error) {
    console.error("Could not log denied activation:", error);
  }
}

export async function desvinculosRecentes(licenseId) {
  const row = await queryOne(
    `select count(*)::int as total
     from public.license_events
     where license_id = $1 and action = 'clear_activation' and notes like $2
       and created_at > now() - interval '30 days'`,
    [licenseId, `%${NOTA_DESVINCULAR_CLIENTE}`]
  );
  return row?.total || 0;
}

/** Ativacoes com uso suspeito nos ultimos 7 dias, para o ADM. */
export async function ativacoesSuspeitas() {
  const muitosIps = await query(
    `select v.license_id, v.activation_id, a.machine_name, l.customer_email,
            l.product_id, count(distinct v.ip_address)::int as ips,
            max(v.created_at) as ultimo
     from public.validation_logs v
     join public.activations a on a.id = v.activation_id
     join public.licenses l on l.id = v.license_id
     where v.result = 'ACTIVE' and v.created_at > now() - interval '7 days'
     group by v.license_id, v.activation_id, a.machine_name, l.customer_email, l.product_id
     having count(distinct v.ip_address) >= $1
     order by ips desc
     limit 50`,
    [ALERTA_IPS_7_DIAS]
  );

  const muitosDesvinculos = await query(
    `select e.license_id, l.customer_email, l.product_id, count(*)::int as desvinculos,
            max(e.created_at) as ultimo
     from public.license_events e
     join public.licenses l on l.id = e.license_id
     where e.action = 'clear_activation' and e.created_at > now() - interval '30 days'
     group by e.license_id, l.customer_email, l.product_id
     having count(*) >= $1
     order by desvinculos desc
     limit 50`,
    [LIMITE_DESVINCULAR_30_DIAS]
  );

  const tentativas = await query(
    `select ip_address, count(*)::int as recusas, max(created_at) as ultimo,
            count(distinct email)::int as emails
     from public.validation_logs
     where result = 'DENIED' and created_at > now() - interval '7 days'
     group by ip_address
     having count(*) >= $1
     order by recusas desc
     limit 50`,
    [LIMITE_RECUSAS_POR_IP]
  );

  return { muitosIps, muitosDesvinculos, tentativas };
}
