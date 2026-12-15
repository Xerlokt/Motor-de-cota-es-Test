import { randomUUID } from "node:crypto";
import type { CotacaoRepository } from "@/application/ports/cotacao-repository";
import type { CotacaoRetrato, NovaCotacao } from "@/domain/cotacao-retrato";

/** Guarda e devolve cópias: ninguém consegue alterar o retrato por fora. */
export class InMemoryCotacaoRepository implements CotacaoRepository {
  private readonly itens: CotacaoRetrato[] = [];

  async salvar(nova: NovaCotacao): Promise<CotacaoRetrato> {
    const retrato: CotacaoRetrato = structuredClone({ ...nova, id: randomUUID(), numero: this.itens.length + 1, token: randomUUID() });
    this.itens.push(retrato);
    return structuredClone(retrato);
  }
  async buscarPorToken(token: string) { return this.copia(this.itens.find((c) => c.token === token)); }
  async buscarPorNumero(numero: number) { return this.copia(this.itens.find((c) => c.numero === numero)); }
  async listar() { return structuredClone(this.itens); }
  async listarPorNegociacao(id: string) { return structuredClone(this.itens.filter((c) => c.negociacao_id === id).sort((a, b) => b.numero - a.numero)); }
  private copia(c: CotacaoRetrato | undefined) { return c ? structuredClone(c) : null; }
}
