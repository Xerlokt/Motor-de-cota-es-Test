import type { Ator } from "@/domain/acesso";
import { calcularCotacao, type CotacaoEntrada, type CotacaoResultado } from "@/domain/calcular-cotacao";
import type { CotacaoRetrato } from "@/domain/cotacao-retrato";
import { hojeEmSaoPaulo } from "@/domain/data";
import type { Negociacao } from "@/domain/negociacao";
import type { Centavos } from "@/domain/money";
import { exigirLogin, podeVer } from "../acesso";
import { AcessoNegadoError, ConfigInvalidaError } from "../errors";
import type { CatalogRepository } from "../ports/catalog-repository";
import type { Clock } from "../ports/clock";
import type { CotacaoRepository } from "../ports/cotacao-repository";
import type { NegociacaoRepository } from "../ports/negociacao-repository";
import { GerarCotacao, type GerarCotacaoOutput } from "./gerar-cotacao";

/** O que o vendedor ajusta. O veículo e a data não vêm daqui: vêm da negociação e do relógio. */
export interface Ajustes {
  base: string;
  plano?: string;
  adicionais?: Record<string, string[]>;
  adesoes?: Record<string, Centavos>;
  cupom_pct?: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class CotarNegociacao {
  private readonly gerarCotacao: GerarCotacao;

  constructor(
    private readonly negociacoes: NegociacaoRepository,
    private readonly catalogo: CatalogRepository,
    private readonly cotacoes: CotacaoRepository,
    private readonly clock: Clock,
  ) {
    this.gerarCotacao = new GerarCotacao(catalogo, cotacoes, clock);
  }

  /** Calcula para o vendedor ver os planos lado a lado. Não grava nada. */
  async previa(ator: Ator | null, negociacaoId: string, ajustes: Ajustes): Promise<CotacaoResultado> {
    const n = await this.carregar(ator, negociacaoId);
    return calcularCotacao(await this.catalogo.carregar(), this.entrada(n, ajustes));
  }

  /** R26: grava o retrato. Na primeira cotação, o negócio sai de "Novo lead" para "Cotação". */
  async gerar(ator: Ator | null, negociacaoId: string, ajustes: Ajustes): Promise<GerarCotacaoOutput> {
    const quem = exigirLogin(ator);
    const n = await this.carregar(quem, negociacaoId);
    const r = await this.gerarCotacao.execute({
      entrada: this.entrada(n, ajustes), usuario: { id: quem.id, nome: quem.nome }, placa: n.veiculo.placa, negociacaoId: n.id,
    });
    if (r.ok) {
      // Condicional: não desfaz uma etapa mais adiantada. Falha aqui não pode esconder a cotação já gravada.
      await this.negociacoes.moverSe(n.id, "novo_lead", "cotacao", this.clock.agora().toISOString()).catch((e) => console.error("[cotar] não moveu a etapa:", e));
    }
    return r;
  }

  async cotacoesDaNegociacao(ator: Ator | null, negociacaoId: string): Promise<CotacaoRetrato[]> {
    const n = await this.carregar(ator, negociacaoId);
    return this.cotacoes.listarPorNegociacao(n.id);
  }

  private async carregar(ator: Ator | null, id: string): Promise<Negociacao> {
    const quem = exigirLogin(ator);
    const n = UUID.test(id) ? await this.negociacoes.buscar(id) : null;
    if (!n) throw new ConfigInvalidaError([{ campo: "negociacao", mensagem: "Negociação não encontrada" }]);
    if (!podeVer(quem, n)) throw new AcessoNegadoError("Essa negociação é de outro vendedor");
    return n;
  }

  private entrada(n: Negociacao, a: Ajustes): CotacaoEntrada {
    const v = n.veiculo;
    return {
      data: hojeEmSaoPaulo(this.clock.agora()), base: a.base, uf: v.uf, tipo: v.tipo, marca: v.marca, modelo: v.modelo,
      ano_modelo: v.ano_modelo, valor_fipe_centavos: v.valor_fipe_centavos,
      ...(a.plano ? { plano: a.plano } : {}), ...(a.adicionais ? { adicionais: a.adicionais } : {}),
      ...(a.adesoes ? { adesoes: a.adesoes } : {}), ...(a.cupom_pct !== undefined ? { cupom_pct: a.cupom_pct } : {}),
    };
  }
}
