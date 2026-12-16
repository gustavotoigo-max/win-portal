"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import AdminCouponActions from "@/components/admin/AdminCouponActions";

// Linha da tabela de cupons, com edição na própria tabela.
// Os textos de data chegam prontos do servidor (evita diferença de formatação entre servidor e navegador).
export default function AdminCouponRow({ coupon: c }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const initial = {
    percentOff: c.percentOff,
    validUntil: c.validUntilDate || "",
    maxUses: c.maxUses ?? "",
    licenseDays: c.licenseDays ?? "",
    maxMachines: c.maxMachines,
    note: c.note || ""
  };
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const id = (name) => `cp-${c.id}-${name}`;

  function open() {
    setForm(initial);
    setMessage(null);
    setEditing(true);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: c.id, edit: form })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.ok) {
        setMessage({ type: "error", text: payload.message || "Não foi possível salvar." });
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Não foi possível salvar." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Fragment>
      <tr>
        <td className="mono">{c.code}{c.note ? <small className="muted block">{c.note}</small> : null}</td>
        <td>{c.percentOff}%</td>
        <td>{c.productLabel}</td>
        <td>{c.validUntilText}</td>
        <td>{c.uses}{c.maxUses ? ` de ${c.maxUses}` : ""}</td>
        <td>{c.licenseDays ? `${c.licenseDays} dias` : "Sem prazo"} · {c.maxMachines} PC</td>
        <td><span className={`status ${c.statusClass}`}>{c.statusText}</span></td>
        <td>
          {c.redemptions.length === 0 ? "-" : (
            <details>
              <summary>{c.redemptions.length} conta(s)</summary>
              <ul className="plain-list">
                {c.redemptions.map((r) => <li key={r.email + r.at}>{r.email} <small className="muted">{r.at}</small></li>)}
              </ul>
            </details>
          )}
        </td>
        <td>
          <AdminCouponActions id={c.id} active={c.active} used={c.uses > 0} editing={editing} onEdit={editing ? () => setEditing(false) : open} />
        </td>
      </tr>
      {editing && (
        <tr className="coupon-edit-row">
          <td colSpan={9}>
            <form className="coupon-create-form" onSubmit={save}>
              <div>
                <label htmlFor={id("percent")}>Desconto (%)</label>
                <input id={id("percent")} type="number" min="1" max="100" value={form.percentOff} onChange={set("percentOff")} required />
              </div>
              <div>
                <label htmlFor={id("until")}>Válido até</label>
                <input id={id("until")} type="date" value={form.validUntil} onChange={set("validUntil")} title="Vazio: sem prazo" />
              </div>
              <div>
                <label htmlFor={id("uses")}>Limite de usos</label>
                <input id={id("uses")} type="number" min={Math.max(1, c.uses)} value={form.maxUses} onChange={set("maxUses")} placeholder="sem limite" />
              </div>
              <div>
                <label htmlFor={id("days")}>Licença por (dias)</label>
                <input id={id("days")} type="number" min="1" value={form.licenseDays} onChange={set("licenseDays")} placeholder="sem prazo" />
              </div>
              <div>
                <label htmlFor={id("machines")}>Computadores</label>
                <input id={id("machines")} type="number" min="1" max="10" value={form.maxMachines} onChange={set("maxMachines")} required />
              </div>
              <div className="coupon-note">
                <label htmlFor={id("note")}>Anotação</label>
                <input id={id("note")} value={form.note} onChange={set("note")} maxLength={200} />
              </div>
              <p className="hint coupon-hint">
                Código e produto não mudam. As mudanças valem para os próximos usos; licenças já emitidas continuam como estão.
              </p>
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
              {message && <p className={`form-message ${message.type}`}>{message.text}</p>}
            </form>
          </td>
        </tr>
      )}
    </Fragment>
  );
}
