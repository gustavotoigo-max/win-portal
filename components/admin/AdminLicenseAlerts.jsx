// Alertas de uso suspeito das licencas (dados de lib/licenses/protecao.js).
// Componente de servidor: so exibe, as acoes continuam no painel de licencas.

function quando(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo"
  }).format(new Date(value));
}

export default function AdminLicenseAlerts({ alerts, productNames, limits }) {
  if (!alerts) {
    return <p className="muted">Não foi possível carregar os alertas agora.</p>;
  }

  const { muitosIps, muitosDesvinculos, tentativas } = alerts;
  if (!muitosIps.length && !muitosDesvinculos.length && !tentativas.length) {
    return <p className="muted">Nenhum uso suspeito nos últimos dias.</p>;
  }

  const produto = (id) => productNames.get(id) || id || "-";

  return (
    <>
      {muitosIps.length > 0 && (
        <>
          <h3>Mesmo computador conferindo de {limits.ips} ou mais IPs (7 dias)</h3>
          <p className="muted small">Pode ser a mesma licença copiada para vários lugares. Confira e, se for o caso, limpe a ativação ou bloqueie a licença.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Cliente</th><th>Produto</th><th>Computador</th><th>IPs</th><th>Último</th></tr></thead>
              <tbody>
                {muitosIps.map((row) => (
                  <tr key={row.activation_id}>
                    <td>{row.customer_email || "-"}</td>
                    <td>{produto(row.product_id)}</td>
                    <td>{row.machine_name || "-"}</td>
                    <td>{row.ips}</td>
                    <td>{quando(row.ultimo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {muitosDesvinculos.length > 0 && (
        <>
          <h3>Licenças com {limits.desvinculos} ou mais computadores desvinculados (30 dias)</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Cliente</th><th>Produto</th><th>Desvinculados</th><th>Último</th></tr></thead>
              <tbody>
                {muitosDesvinculos.map((row) => (
                  <tr key={row.license_id}>
                    <td>{row.customer_email || "-"}</td>
                    <td>{produto(row.product_id)}</td>
                    <td>{row.desvinculos}</td>
                    <td>{quando(row.ultimo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tentativas.length > 0 && (
        <>
          <h3>IPs com muitas ativações recusadas (7 dias)</h3>
          <p className="muted small">Chave ou e-mail errados repetidas vezes. Acima de {limits.recusas} recusas em {limits.janela} minutos o site bloqueia novas tentativas desse IP.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>IP</th><th>Recusas</th><th>E-mails diferentes</th><th>Último</th></tr></thead>
              <tbody>
                {tentativas.map((row) => (
                  <tr key={row.ip_address || "sem-ip"}>
                    <td className="mono">{row.ip_address || "-"}</td>
                    <td>{row.recusas}</td>
                    <td>{row.emails}</td>
                    <td>{quando(row.ultimo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
