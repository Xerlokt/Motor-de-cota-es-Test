import type { Centavos } from "@/domain/money";
import type { TipoVeiculo } from "@/domain/types";

export interface OpcaoFipe { codigo: string; nome: string }
export interface ValorFipe { marca: string; modelo: string; ano_modelo: number; combustivel: string; codigo_fipe: string; mes_referencia: string; valor_centavos: Centavos }

/** A API da FIPE falhou, demorou ou recusou (limite de uso). O vendedor segue digitando à mão. */
export class FipeIndisponivelError extends Error {
  constructor(message = "A consulta à tabela FIPE não está disponível agora. Digite os dados à mão.") { super(message); this.name = "FipeIndisponivelError"; }
}

export interface FipeGateway {
  marcas(tipo: TipoVeiculo): Promise<OpcaoFipe[]>;
  modelos(tipo: TipoVeiculo, marca: string): Promise<OpcaoFipe[]>;
  anos(tipo: TipoVeiculo, marca: string, modelo: string): Promise<OpcaoFipe[]>;
  valor(tipo: TipoVeiculo, marca: string, modelo: string, ano: string): Promise<ValorFipe>;
}
