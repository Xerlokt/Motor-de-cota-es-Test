import type { CotacaoRetrato, NovaCotacao } from "@/domain/cotacao-retrato";

/** Só grava e lê: não existe atualizar nem apagar (R26). */
export interface CotacaoRepository {
  salvar(nova: NovaCotacao): Promise<CotacaoRetrato>;
  buscarPorToken(token: string): Promise<CotacaoRetrato | null>;
  buscarPorNumero(numero: number): Promise<CotacaoRetrato | null>;
  listar(): Promise<CotacaoRetrato[]>;
  /** Mais nova primeiro. */
  listarPorNegociacao(negociacaoId: string): Promise<CotacaoRetrato[]>;
}
