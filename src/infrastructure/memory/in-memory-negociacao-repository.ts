import { randomUUID } from "node:crypto";
import type { NegociacaoRepository, NovaNegociacaoGravavel } from "@/application/ports/negociacao-repository";
import type { Etapa, Negociacao } from "@/domain/negociacao";

export class InMemoryNegociacaoRepository implements NegociacaoRepository {
  private itens: Negociacao[] = [];

  async criar(nova: NovaNegociacaoGravavel) {
    const n: Negociacao = {
      cliente: nova.cliente, veiculo: nova.veiculo, id: randomUUID(), numero: this.itens.length + 1,
      criada_em: nova.criada_em, atualizada_em: nova.criada_em, vendedor_id: nova.vendedor_id, vendedor_nome: nova.vendedor_nome, etapa: "novo_lead",
    };
    this.itens.push(structuredClone(n));
    return structuredClone(n);
  }
  async buscar(id: string) { const n = this.itens.find((x) => x.id === id); return n ? structuredClone(n) : null; }
  async listar(filtro: { vendedor_id?: string } = {}) {
    return structuredClone(this.itens.filter((n) => !filtro.vendedor_id || n.vendedor_id === filtro.vendedor_id)
      .sort((a, b) => b.atualizada_em.localeCompare(a.atualizada_em) || b.numero - a.numero));
  }
  async moverSe(id: string, de: Etapa, para: Etapa, em: string) {
    const n = this.itens.find((x) => x.id === id);
    if (!n || n.etapa !== de) return false;
    n.etapa = para; n.atualizada_em = em; delete n.motivo_perda;
    return true;
  }
  async mover(id: string, etapa: Etapa, em: string, motivo?: string) {
    const n = this.itens.find((x) => x.id === id);
    if (!n) return null;
    n.etapa = etapa; n.atualizada_em = em;
    if (etapa === "perdida" && motivo) n.motivo_perda = motivo; else delete n.motivo_perda;
    return structuredClone(n);
  }
}
