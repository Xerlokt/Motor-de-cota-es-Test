import { CotacaoError, isCotacaoError, type CotacaoErrorCode } from "./errors";
import { formatBRL, type Centavos } from "./money";
import type { Catalogo, TipoVeiculo } from "./types";
import { resolveAdicionais } from "./services/adicionais";
import { classifyVeiculo } from "./services/categoria-classifier";
import { calcularMensalidadeFinal, validarCupom } from "./services/desconto";
import { findFaixa } from "./services/faixa-finder";
import { selectPlanos, servicosComoTexto } from "./services/planos";
import { adesaoDeTabela, calcularParticipacao, type Participacao } from "./services/precificacao";
import { resolveRegional } from "./services/regional-resolver";
import { selectTabelaVigente } from "./services/tabela-vigente";
import { validaAte } from "./services/validade";

export interface CotacaoEntrada {
  data: string;
  base: string;
  uf?: string;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number;
  valor_fipe_centavos: Centavos;
  plano?: string;
  adicionais?: Record<string, string[]>;
  adesoes?: Record<string, Centavos>;
  cupom_pct?: number;
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string;
  selecionado: boolean;
  servicos: string[];
  adicionais_oferecidos: { id: string; nome: string; preco_centavos: Centavos }[];
  adicionais_marcados: string[];
  adicionais_detalhe: { id: string; nome: string; preco_centavos: Centavos }[];
  adicionais_centavos: Centavos;
  mensalidade_original_centavos: Centavos;
  cupom_pct: number;
  mensalidade_final_centavos: Centavos;
  adesao_original_centavos: Centavos;
  adesao_final_centavos: Centavos;
}

export type MotivoFora = "nao_coberto" | "ano_nao_coberto" | "sem_faixa" | "acima_do_teto";

export type CotacaoResultado =
  | {
      status: "ok"; regional: string; tabela: string; categoria: string;
      faixa: [Centavos, Centavos]; participacao: Participacao; cobra_rastreador: boolean;
      adesao_final_centavos: Centavos; planos: PlanoCotado[]; valida_ate: string;
    }
  | {
      status: "fora_da_tabela"; regional: string; tabela: string; categoria: string | null;
      motivo: MotivoFora; mensagem: string; teto_centavos: Centavos | null; cobre_desde: number | null; valida_ate: string;
    }
  | { status: "erro"; code: CotacaoErrorCode; message: string };

const TIPOS: TipoVeiculo[] = ["carro", "moto", "caminhao"];

/** JSON pode trazer null onde o campo é opcional: null conta como ausente. */
function normalizarEntrada(e: CotacaoEntrada): CotacaoEntrada {
  const n = <T>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);
  return {
    ...e, uf: n(e.uf), ano_modelo: n(e.ano_modelo), plano: n(e.plano),
    adicionais: n(e.adicionais), adesoes: n(e.adesoes), cupom_pct: n(e.cupom_pct),
  };
}

function dataReal(data: string): boolean {
  const d = new Date(`${data}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

function validarEntrada(e: CotacaoEntrada): void {
  const invalida = (msg: string): never => { throw new CotacaoError("entrada_invalida", msg); };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.data ?? "") || !dataReal(e.data)) invalida("Data inválida");
  if (!TIPOS.includes(e.tipo)) invalida("Tipo de veículo inválido");
  if (!Number.isInteger(e.valor_fipe_centavos) || e.valor_fipe_centavos <= 0) invalida("Valor FIPE inválido");
  if (!e.marca?.trim() || !e.modelo?.trim()) invalida("Informe marca e modelo");
  for (const [plano, valor] of Object.entries(e.adesoes ?? {})) {
    if (!Number.isInteger(valor) || valor < 0) invalida(`Adesão combinada inválida para o plano ${plano}`);
  }
  validarCupom(e.cupom_pct);
}

/** Orquestra as regras R1–R25. Nunca lança: devolve erro, fora da tabela ou ok. */
export function calcularCotacao(catalogo: Catalogo, entrada: CotacaoEntrada): CotacaoResultado {
  try {
    return calcular(catalogo, normalizarEntrada(entrada));
  } catch (e) {
    if (isCotacaoError(e)) return { status: "erro", code: e.code, message: e.message };
    throw e;
  }
}

function calcular(catalogo: Catalogo, entrada: CotacaoEntrada): CotacaoResultado {
  validarEntrada(entrada);

  const regional = resolveRegional(catalogo.regionais, catalogo.bases, entrada.base, entrada.uf);
  const tabela = selectTabelaVigente(catalogo.tabelas, regional, entrada.data);
  const valida_ate = validaAte(entrada.data);
  const MENSAGENS: Record<MotivoFora, (x: { teto?: Centavos | null; desde?: number | null }) => string> = {
    nao_coberto: () => "Sem plano disponível para esse veículo",
    ano_nao_coberto: (x) => `Ano do veículo não coberto: a cobertura vale a partir de ${x.desde}`,
    acima_do_teto: (x) => `Valor FIPE acima do teto de ${formatBRL(x.teto ?? 0)} para essa categoria`,
    sem_faixa: () => "Essa categoria não tem tabela de preços nessa regional",
  };
  const fora = (
    motivo: MotivoFora,
    extra: { categoria?: string | null; teto?: Centavos | null; desde?: number | null } = {},
  ): CotacaoResultado => ({
    status: "fora_da_tabela", regional, tabela: tabela.id, categoria: extra.categoria ?? null,
    motivo, mensagem: MENSAGENS[motivo]({ teto: extra.teto, desde: extra.desde }), teto_centavos: extra.teto ?? null, cobre_desde: extra.desde ?? null, valida_ate,
  });

  const classificacao = classifyVeiculo({
    categorias: catalogo.categorias,
    lista: catalogo.listas_de_veiculos[tabela.lista_de_veiculos] ?? {},
    tipo: entrada.tipo, marca: entrada.marca, modelo: entrada.modelo, anoModelo: entrada.ano_modelo,
  });
  if (classificacao.status === "fora") {
    return classificacao.motivo === "ano_nao_coberto"
      ? fora("ano_nao_coberto", { categoria: classificacao.categoriaId, desde: classificacao.cobreDesde })
      : fora("nao_coberto");
  }

  const categoria = classificacao.categoriaId;
  const f = findFaixa(tabela, categoria, entrada.valor_fipe_centavos);
  if (f.status === "fora") {
    return f.motivo === "acima_do_teto"
      ? fora("acima_do_teto", { categoria, teto: f.tetoCentavos })
      : fora("sem_faixa", { categoria });
  }
  const { faixa } = f;

  const planosDisponiveis = selectPlanos(catalogo.planos, faixa, regional, entrada.plano);
  const adesaoTabela = adesaoDeTabela(faixa, tabela);
  const cupom = entrada.cupom_pct ?? 0;

  const planos: PlanoCotado[] = planosDisponiveis.map((plano) => {
    const composicao = plano.composicao[regional] ?? { servicos: [], adicionais: [] };
    const ad = resolveAdicionais(composicao, catalogo.adicionais, entrada.adicionais?.[plano.id] ?? []);
    const original = faixa.mensalidades[plano.id]!;
    return {
      plano: plano.id, nome: plano.nome, descricao: plano.descricao,
      selecionado: entrada.plano === plano.id,
      servicos: servicosComoTexto(composicao.servicos, catalogo.servicos),
      adicionais_oferecidos: ad.oferecidos,
      adicionais_marcados: ad.marcados.map((m) => m.id),
      adicionais_detalhe: ad.marcados,
      adicionais_centavos: ad.totalCentavos,
      mensalidade_original_centavos: original,
      cupom_pct: cupom,
      mensalidade_final_centavos: calcularMensalidadeFinal(original, ad.totalCentavos, cupom),
      adesao_original_centavos: adesaoTabela,
      adesao_final_centavos: entrada.adesoes?.[plano.id] ?? adesaoTabela,
    };
  });

  const escolhido = planos.find((p) => p.selecionado);
  return {
    status: "ok", regional, tabela: tabela.id, categoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao: calcularParticipacao(faixa.participacao, entrada.valor_fipe_centavos),
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_final_centavos: escolhido ? escolhido.adesao_final_centavos : adesaoTabela,
    planos, valida_ate,
  };
}
