import type { Ator } from "@/domain/acesso";
import type { PlanoCotado } from "@/domain/calcular-cotacao";
import type { CotacaoRetrato } from "@/domain/cotacao-retrato";
import { hojeEmSaoPaulo } from "@/domain/data";
import { ETAPAS, type Etapa, type Negociacao } from "@/domain/negociacao";
import { exigirLogin, podeVer } from "../acesso";
import type { Clock } from "../ports/clock";
import type { CotacaoRepository } from "../ports/cotacao-repository";
import type { NegociacaoRepository } from "../ports/negociacao-repository";

export interface LinhaDeCotacao {
  cotacao: CotacaoRetrato;
  cliente_nome?: string;
  negociacao_numero?: number;
  escolhido?: PlanoCotado;
  vencida: boolean;
}

export interface ResumoDoDia {
  abertas: number;
  por_etapa: Record<Etapa, number>;
  cotacoes_hoje: number;
  vendas_hoje: number;
  vendas_mes: number;
}

const diaDe = (iso: string) => hojeEmSaoPaulo(new Date(iso));

/** Visão do vendedor (só o que é dele) ou do administrador (tudo): histórico de cotações e resumo do dia. */
export class Painel {
  constructor(
    private readonly repoNegociacoes: NegociacaoRepository,
    private readonly repoCotacoes: CotacaoRepository,
    private readonly clock: Clock,
  ) {}

  /** Negociações e cotações que o ator pode ver (cotações da mais nova para a mais antiga). */
  private async visiveis(ator: Ator | null): Promise<{ negs: Negociacao[]; cots: CotacaoRetrato[] }> {
    const quem = exigirLogin(ator);
    const negs = await this.repoNegociacoes.listar(quem.papel === "admin" ? {} : { vendedor_id: quem.id });
    const meus = new Set(negs.map((n) => n.id));
    const todas = await this.repoCotacoes.listar();
    const cots = todas
      .filter((c) => podeVer(quem, { vendedor_id: c.usuario_id }) || (c.negociacao_id !== null && meus.has(c.negociacao_id)))
      .sort((a, b) => b.numero - a.numero);
    return { negs, cots };
  }

  async cotacoes(ator: Ator | null, limite = 200): Promise<LinhaDeCotacao[]> {
    const { negs, cots } = await this.visiveis(ator);
    const porId = new Map(negs.map((n) => [n.id, n]));
    const hoje = hojeEmSaoPaulo(this.clock.agora());
    return cots.slice(0, limite).map((cotacao) => {
      const n = cotacao.negociacao_id ? porId.get(cotacao.negociacao_id) : undefined;
      const r = cotacao.resultado;
      const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : undefined;
      return {
        cotacao,
        ...(n ? { cliente_nome: n.cliente.nome, negociacao_numero: n.numero } : {}),
        ...(escolhido ? { escolhido } : {}),
        vencida: hoje > r.valida_ate,
      };
    });
  }

  async resumo(ator: Ator | null): Promise<ResumoDoDia> {
    const { negs, cots } = await this.visiveis(ator);
    const hoje = hojeEmSaoPaulo(this.clock.agora());
    const mes = hoje.slice(0, 7);
    const por_etapa = Object.fromEntries(ETAPAS.map((e) => [e.id, 0])) as Record<Etapa, number>;
    for (const n of negs) por_etapa[n.etapa]++;
    const vendas = negs.filter((n) => n.etapa === "venda").map((n) => diaDe(n.atualizada_em));
    return {
      abertas: negs.filter((n) => n.etapa !== "venda" && n.etapa !== "perdida").length,
      por_etapa,
      cotacoes_hoje: cots.filter((c) => diaDe(c.criada_em) === hoje).length,
      vendas_hoje: vendas.filter((d) => d === hoje).length,
      vendas_mes: vendas.filter((d) => d.startsWith(mes)).length,
    };
  }
}
