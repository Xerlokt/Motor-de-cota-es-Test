import type { Agregado, EntidadesDoCatalogo } from "@/domain/config/catalogo-ops";
import type { Catalogo } from "@/domain/types";

export type Mudanca =
  | { tipo: "salvar"; agregado: Agregado; entidade: EntidadesDoCatalogo[Agregado] }
  | { tipo: "remover"; agregado: Agregado; id: string };

/**
 * Edita o catálogo de forma atômica e serializada: lê o estado atual, deixa quem chama decidir
 * (e validar) a mudança em cima dele e a grava, tudo sob o mesmo lock. Duas edições simultâneas
 * nunca validam sobre um estado que a outra já mudou. Se `decidir` lançar, nada é gravado.
 */
export interface CatalogWriter {
  editar(decidir: (atual: Catalogo) => Mudanca): Promise<void>;
}
