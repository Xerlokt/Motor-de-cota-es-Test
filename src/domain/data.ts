/** O dia de hoje em São Paulo (AAAA-MM-DD). A data da cotação nunca pode seguir o relógio do servidor (UTC). */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}
