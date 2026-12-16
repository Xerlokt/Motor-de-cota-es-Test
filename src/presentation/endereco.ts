const HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

/** Endereço do site para montar links. Cabeçalhos do pedido só valem se tiverem cara de host. */
export function montarEndereco({ fixo, host, proto }: { fixo?: string | null; host?: string | null; proto?: string | null }): string {
  const f = fixo?.trim().replace(/\/+$/, "");
  if (f) return f;
  if (!host || !HOST.test(host)) return "http://localhost:3000";
  const h = host;
  const local = h.startsWith("localhost") || h.startsWith("127.");
  const p = proto === "http" || proto === "https" ? proto : local ? "http" : "https";
  return `${p}://${h}`;
}
