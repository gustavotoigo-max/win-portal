"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

// Licença antiga sem a chave legível: gera uma chave nova para ativar os programas por e-mail e chave.
export default function NewKeyButton({ licenseId }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function generate() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/conta/nova-chave", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ licenseId })
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.message || "Não foi possível gerar a chave.");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Não foi possível gerar a chave.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="new-key">
      <p className="muted small">Esta licença é anterior às chaves. Gere a chave para ativar o programa com o seu e-mail.</p>
      <button className="btn btn-primary btn-sm" type="button" disabled={isLoading || isPending} onClick={generate}>
        {isLoading || isPending ? "Gerando..." : "Gerar chave"}
      </button>
      {error && <span className="form-message error">{error}</span>}
    </div>
  );
}
