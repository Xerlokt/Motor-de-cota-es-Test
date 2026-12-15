import type { CatalogRepository } from "@/application/ports/catalog-repository";
import type { Catalogo } from "@/domain/types";

/**
 * Decorator: evita recarregar o catálogo inteiro (~0,5 MB, 16 consultas) a cada cotação.
 * Vale por `ttlMs`; a Configuração chama `invalidar()` ao salvar.
 */
export class CachedCatalogRepository implements CatalogRepository {
  private emCache: { catalogo: Promise<Catalogo>; expiraEm: number } | null = null;

  constructor(
    private readonly inner: CatalogRepository,
    private readonly ttlMs = 60_000,
    private readonly agora: () => number = Date.now,
  ) {}

  carregar(): Promise<Catalogo> {
    const t = this.agora();
    if (this.emCache && t < this.emCache.expiraEm) return this.emCache.catalogo;

    const catalogo = this.inner.carregar();
    const entrada = { catalogo, expiraEm: t + this.ttlMs };
    this.emCache = entrada;
    catalogo.catch(() => { if (this.emCache === entrada) this.emCache = null; }); // erro não fica guardado
    return catalogo;
  }

  invalidar(): void {
    this.emCache = null;
  }
}
