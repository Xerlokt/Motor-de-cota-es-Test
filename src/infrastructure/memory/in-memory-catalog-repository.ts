import type { CatalogRepository } from "@/application/ports/catalog-repository";
import type { Catalogo } from "@/domain/types";

/** Para testes: devolve o próprio objeto, então o teste pode "mudar a tabela". */
export class InMemoryCatalogRepository implements CatalogRepository {
  constructor(private readonly catalogo: Catalogo) {}
  async carregar(): Promise<Catalogo> { return this.catalogo; }
}
