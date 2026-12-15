/** R25: a proposta vale até a data da cotação + 7 dias (datas AAAA-MM-DD, sem fuso). */
export function validaAte(data: string): string {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  const d = new Date(Date.UTC(ano, mes - 1, dia + 7));
  return d.toISOString().slice(0, 10);
}
