import type { Centavos } from "./money";

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export interface Regional { id: string; nome: string; ufs: string[] }
export interface Base { id: string; nome: string; publico?: string; regionais: string[] }
export interface Categoria { id: string; nome: string; tipo_veiculo: TipoVeiculo; desempate: number }
export interface Servico { id: string; nome: string; tipo?: string; descricao?: string }
export interface Adicional { id: string; nome: string; preco_centavos: Centavos; conflita_com: string[] }

export interface ServicoDoPlano { servico: string; detalhe?: string }
export interface AdicionalDoPlano { adicional: string; preco_centavos: Centavos }
export interface Composicao { servicos: ServicoDoPlano[]; adicionais: AdicionalDoPlano[] }
export interface Plano {
  id: string; nome: string; descricao: string; tipo_veiculo: TipoVeiculo; ordem: number;
  regionais: string[]; composicao: Record<string, Composicao>;
}

export type ParticipacaoDaFaixa =
  | { tipo: "fixa"; centavos: Centavos }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string; fipe_de_centavos: Centavos; fipe_ate_centavos: Centavos;
  adesao_centavos: Centavos | null; participacao: ParticipacaoDaFaixa;
  cobra_rastreador: boolean; mensalidades: Record<string, Centavos>;
}

export interface Tabela {
  id: string; regional: string; nome: string; vigente_de: string; vigente_ate: string | null;
  adesao_padrao_centavos: Centavos; lista_de_veiculos: string;
  teto_centavos: Record<string, Centavos>; faixas: Faixa[];
}

export interface MarcaNaLista { marca: string; ano_minimo: number | null; familias: string[]; versoes: string[] }
export type ListaDeVeiculos = Record<string, MarcaNaLista[]>;

export interface Catalogo {
  regionais: Regional[]; bases: Base[]; categorias: Categoria[]; servicos: Servico[];
  adicionais: Adicional[]; planos: Plano[]; tabelas: Tabela[];
  listas_de_veiculos: Record<string, ListaDeVeiculos>;
}
