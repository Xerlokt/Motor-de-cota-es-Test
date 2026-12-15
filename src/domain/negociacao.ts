import { UFS_DO_BRASIL, type ProblemaDeConfig } from "./config/validar-catalogo";
import type { Centavos } from "./money";
import type { TipoVeiculo } from "./types";

export type Etapa = "novo_lead" | "cotacao" | "em_negociacao" | "venda" | "perdida";

export const ETAPAS: { id: Etapa; nome: string }[] = [
  { id: "novo_lead", nome: "Novo lead" },
  { id: "cotacao", nome: "Cotação" },
  { id: "em_negociacao", nome: "Em negociação" },
  { id: "venda", nome: "Venda" },
  { id: "perdida", nome: "Perdida" },
];

export interface Cliente { nome: string; celular: string; email?: string }
export interface VeiculoDaNegociacao {
  placa?: string; tipo: TipoVeiculo; marca: string; modelo: string; ano_modelo: number; valor_fipe_centavos: Centavos; uf: string;
}
export interface NovaNegociacao { cliente: Cliente; veiculo: VeiculoDaNegociacao }

export interface Negociacao extends NovaNegociacao {
  id: string;
  numero: number;
  criada_em: string;
  atualizada_em: string;
  vendedor_id: string;
  vendedor_nome: string;
  etapa: Etapa;
  /** Preenchido quando vai para "Perdida" (opcional). */
  motivo_perda?: string;
}

const TIPOS = ["carro", "moto", "caminhao"];
const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max && !v.includes("\u0000");
const opcional = (v: unknown, max: number): boolean => v === undefined || v === null || v === "" || (typeof v === "string" && v.length <= max && !v.includes("\u0000"));

/** Valida o que o vendedor digitou. Nunca lança; devolve os problemas por campo. */
export function validarNovaNegociacao(n: NovaNegociacao): ProblemaDeConfig[] {
  const problemas: ProblemaDeConfig[] = [];
  const erro = (campo: string, mensagem: string) => problemas.push({ campo, mensagem });
  if (typeof n !== "object" || n === null) return [{ campo: "negociacao", mensagem: "Dados da negociação ausentes" }];
  const { cliente: c, veiculo: v } = n;
  if (typeof c !== "object" || c === null) erro("cliente", "Dados do cliente ausentes");
  else {
    if (!texto(c.nome, 200)) erro("cliente.nome", "Informe o nome do cliente (até 200 caracteres)");
    const cel = typeof c.celular === "string" ? c.celular.replace(/\D/g, "") : "";
    if (cel.length < 10 || cel.length > 13) erro("cliente.celular", "Celular inválido: informe DDD e número");
    if (!opcional(c.email, 254) || (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email))) erro("cliente.email", "E-mail inválido");
  }
  if (typeof v !== "object" || v === null) erro("veiculo", "Dados do veículo ausentes");
  else {
    if (v.placa && !/^[A-Za-z]{3}[0-9][A-Za-z0-9][0-9]{2}$/.test(v.placa)) erro("veiculo.placa", "Placa inválida (ex.: ABC1D23 ou ABC1234)");
    if (!TIPOS.includes(v.tipo)) erro("veiculo.tipo", "Escolha carro, moto ou caminhão");
    if (!texto(v.marca, 200)) erro("veiculo.marca", "Informe a marca");
    if (!texto(v.modelo, 200)) erro("veiculo.modelo", "Informe o modelo");
    if (!Number.isInteger(v.ano_modelo) || v.ano_modelo < 1900 || v.ano_modelo > 2100) erro("veiculo.ano_modelo", "Ano do modelo inválido");
    if (!Number.isSafeInteger(v.valor_fipe_centavos) || v.valor_fipe_centavos <= 0) erro("veiculo.valor_fipe_centavos", "Informe o valor FIPE maior que zero");
    if (typeof v.uf !== "string" || !UFS_DO_BRASIL.has(v.uf.toUpperCase())) erro("veiculo.uf", "Escolha o estado onde o veículo circula");
  }
  return problemas;
}

export function podeMover(de: Etapa, para: Etapa): { ok: true } | { ok: false; mensagem: string } {
  if (!ETAPAS.some((e) => e.id === para)) return { ok: false, mensagem: "Etapa desconhecida" };
  if (de === para) return { ok: false, mensagem: "A negociação já está nessa etapa" };
  return { ok: true };
}
