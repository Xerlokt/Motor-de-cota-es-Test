import { percentOf, type Centavos } from "../money";
import type { Faixa, ParticipacaoDaFaixa, Tabela } from "../types";

export interface Participacao { tipo: "fixa" | "percentual"; bps: number | null; valor_centavos: Centavos }

/** R14: adesão da faixa; se vazia, a padrão da tabela. */
export function adesaoDeTabela(faixa: Faixa, tabela: Tabela): Centavos {
  return faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;
}

/** R15 + R17: fixa em centavos, ou percentual da FIPE arredondado meio centavo pra cima. */
export function calcularParticipacao(p: ParticipacaoDaFaixa, valorFipe: Centavos): Participacao {
  if (p.tipo === "fixa") return { tipo: "fixa", bps: null, valor_centavos: p.centavos };
  return { tipo: "percentual", bps: p.bps, valor_centavos: percentOf(valorFipe, p.bps) };
}
