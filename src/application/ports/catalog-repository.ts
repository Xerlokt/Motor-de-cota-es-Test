import type { Catalogo } from "@/domain/types";

export interface CatalogRepository {
  carregar(): Promise<Catalogo>;
}
