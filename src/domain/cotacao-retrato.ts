import type { CotacaoEntrada, CotacaoResultado } from "./calcular-cotacao";
import type { Centavos } from "./money";
import type { TipoVeiculo } from "./types";

export type ResultadoGravavel = Exclude<CotacaoResultado, { status: "erro" }>;

export interface VeiculoCotado {
  placa?: string;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number;
  valor_fipe_centavos: Centavos;
  uf?: string;
}

/** R26: o retrato da cotação. Gravado uma vez, nunca muda. */
export interface CotacaoRetrato {
  id: string;
  numero: number;
  token: string;
  criada_em: string;
  usuario_id: string;
  usuario_nome: string;
  negociacao_id: string | null;
  veiculo: VeiculoCotado;
  entrada: CotacaoEntrada;
  resultado: ResultadoGravavel;
}

/** O que o caso de uso entrega ao repositório; id, número e token são dele. */
export type NovaCotacao = Omit<CotacaoRetrato, "id" | "numero" | "token">;
