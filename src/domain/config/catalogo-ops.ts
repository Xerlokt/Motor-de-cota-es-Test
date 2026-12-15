import type { Adicional, Base, Catalogo, Plano, Regional, Servico, Tabela } from "../types";

export interface EntidadesDoCatalogo {
  regionais: Regional; bases: Base; servicos: Servico; adicionais: Adicional; planos: Plano; tabelas: Tabela;
}
export type Agregado = keyof EntidadesDoCatalogo;
export const AGREGADOS: Agregado[] = ["regionais", "bases", "servicos", "adicionais", "planos", "tabelas"];

/** R11: o teto de cada categoria é o maior `fipe_ate` das suas faixas; nunca é digitado. */
export function recalcularTeto(t: Tabela): Tabela {
  const teto: Record<string, number> = {};
  for (const f of t.faixas) teto[f.categoria] = Math.max(teto[f.categoria] ?? 0, f.fipe_ate_centavos);
  return { ...t, teto_centavos: teto };
}

function normalizar<A extends Agregado>(agregado: A, e: EntidadesDoCatalogo[A]): EntidadesDoCatalogo[A] {
  return (agregado === "tabelas" ? recalcularTeto(e as Tabela) : e) as EntidadesDoCatalogo[A];
}

/** Devolve um catálogo novo com a entidade criada (no fim) ou substituída (na mesma posição). */
export function salvarEntidade<A extends Agregado>(c: Catalogo, agregado: A, entidade: EntidadesDoCatalogo[A]): Catalogo {
  const lista = [...(c[agregado] as EntidadesDoCatalogo[A][])];
  const nova = structuredClone(normalizar(agregado, entidade));
  const i = lista.findIndex((x) => x.id === nova.id);
  if (i >= 0) lista[i] = nova; else lista.push(nova);
  return { ...c, [agregado]: lista };
}

export function removerEntidade(c: Catalogo, agregado: Agregado, id: string): Catalogo {
  return { ...c, [agregado]: (c[agregado] as { id: string }[]).filter((x) => x.id !== id) };
}

export const existe = (c: Catalogo, agregado: Agregado, id: string): boolean =>
  (c[agregado] as { id: string }[]).some((x) => x.id === id);
