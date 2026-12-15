/** Entrada e saída de valores nas telas. Por baixo é sempre inteiro (centavos, bps), nunca ponto flutuante. */

const MAX_DIGITOS_INTEIROS = 13; // com os centavos ainda cabe num inteiro seguro

/** "249,99", "1.249,99", "R$ 77.829,00", "249.99" → centavos. Inválido → null. */
export function reaisParaCentavos(entrada: string): number | null {
  const t = entrada.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (!t) return null;

  let inteiro: string;
  let fracao = "";
  if (t.includes(",")) {
    const partes = t.split(",");
    if (partes.length !== 2) return null;
    [inteiro, fracao] = partes as [string, string];
    if (inteiro.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(inteiro)) return null;
    inteiro = inteiro.replace(/\./g, "");
  } else {
    const pontos = (t.match(/\./g) ?? []).length;
    if (pontos === 1 && /\.\d{1,2}$/.test(t)) [inteiro, fracao] = t.split(".") as [string, string];
    else if (pontos >= 1) {
      if (!/^\d{1,3}(\.\d{3})+$/.test(t)) return null;
      inteiro = t.replace(/\./g, "");
    } else inteiro = t;
  }
  if (!/^\d+$/.test(inteiro) || inteiro.length > MAX_DIGITOS_INTEIROS) return null;
  if (fracao !== "" && !/^\d{1,2}$/.test(fracao)) return null;
  if (t.includes(",") && fracao === "") return null;
  return Number(inteiro) * 100 + Number(fracao.padEnd(2, "0") || "0");
}

/** Centavos → texto para o campo de edição ("249,99"), sem "R$" e sem separador de milhar. */
export function centavosParaReais(centavos: number): string {
  return `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, "0")}`;
}

/** "7" → 700; "7,5" → 750. Só 0 a 100, com até 2 casas. */
export function percentualParaBps(entrada: string): number | null {
  const t = entrada.trim().replace(".", ",");
  if (!/^\d{1,3}(,\d{1,2})?$/.test(t)) return null;
  const [inteiro, fracao = ""] = t.split(",") as [string, string?];
  const bps = Number(inteiro) * 100 + Number((fracao ?? "").padEnd(2, "0") || "0");
  return bps <= 10_000 ? bps : null;
}

export function bpsParaPercentual(bps: number): string {
  const inteiro = Math.floor(bps / 100);
  const resto = bps % 100;
  return resto === 0 ? String(inteiro) : `${inteiro},${String(resto).padStart(2, "0").replace(/0$/, "")}`;
}

/** Nome → id: minúsculas, sem acento, palavras separadas por "_". */
export function slugify(nome: string): string {
  return nome
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60)
    .replace(/_+$/g, "");
}

/** O dia de hoje em São Paulo (AAAA-MM-DD). A data da cotação nunca pode seguir o relógio do servidor (UTC). */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

export function dataParaBR(iso: string | null): string {
  if (!iso) return "sem fim";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
