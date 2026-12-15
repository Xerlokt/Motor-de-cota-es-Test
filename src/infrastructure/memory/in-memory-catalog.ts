import type { CatalogRepository } from "@/application/ports/catalog-repository";
import type { CatalogWriter, Mudanca } from "@/application/ports/catalog-writer";
import { removerEntidade, salvarEntidade } from "@/domain/config/catalogo-ops";
import type { Catalogo } from "@/domain/types";

/** Leitura e escrita do catálogo em memória (testes). `editar` roda uma de cada vez, como o lock do banco. */
export class InMemoryCatalog implements CatalogRepository, CatalogWriter {
  private fila: Promise<unknown> = Promise.resolve();
  constructor(private catalogo: Catalogo) {}

  async carregar(): Promise<Catalogo> { return structuredClone(this.catalogo); }
  snapshot(): Catalogo { return this.catalogo; }

  editar(decidir: (atual: Catalogo) => Mudanca): Promise<void> {
    const execucao = this.fila.then(async () => {
      const m = decidir(structuredClone(this.catalogo));
      this.catalogo = m.tipo === "salvar" ? salvarEntidade(this.catalogo, m.agregado, m.entidade as never) : removerEntidade(this.catalogo, m.agregado, m.id);
    });
    this.fila = execucao.catch(() => undefined);
    return execucao;
  }
}
