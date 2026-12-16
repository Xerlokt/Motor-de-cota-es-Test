"use client";
import { useState } from "react";

/** Copia o link para a área de transferência; se o navegador negar, mostra o link para copiar à mão. */
export function CopiarLink({ url }: { url: string }) {
  const [estado, setEstado] = useState<"parado" | "copiado" | "manual">("parado");
  async function copiar() {
    try { await navigator.clipboard.writeText(url); setEstado("copiado"); setTimeout(() => setEstado("parado"), 2000); }
    catch { setEstado("manual"); }
  }
  return (
    <>
      <button type="button" className="botao sec mini" onClick={copiar}>{estado === "copiado" ? "Link copiado" : "Copiar link"}</button>
      {estado === "manual" ? <input readOnly value={url} aria-label="Link da proposta" onFocus={(e) => e.currentTarget.select()} style={{ minWidth: 260 }} /> : null}
    </>
  );
}
