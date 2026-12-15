import type { Centavos } from "../money";
import type { Faixa, Tabela } from "../types";

export type FaixaResult =
  | { status: "ok"; faixa: Faixa }
  | { status: "fora"; motivo: "sem_faixa" }
  | { status: "fora"; motivo: "acima_do_teto"; tetoCentavos: Centavos };

/** R10–R11: faixa da categoria; as duas pontas valem; acima do teto não cota. */
export function findFaixa(tabela: Tabela, categoriaId: string, valorFipe: Centavos): FaixaResult {
  const faixas = tabela.faixas.filter((f) => f.categoria === categoriaId);
  if (faixas.length === 0) return { status: "fora", motivo: "sem_faixa" };

  const teto = Math.max(...faixas.map((f) => f.fipe_ate_centavos));
  if (valorFipe > teto) return { status: "fora", motivo: "acima_do_teto", tetoCentavos: teto };

  const faixa = faixas.find((f) => f.fipe_de_centavos <= valorFipe && valorFipe <= f.fipe_ate_centavos);
  return faixa ? { status: "ok", faixa } : { status: "fora", motivo: "sem_faixa" };
}
