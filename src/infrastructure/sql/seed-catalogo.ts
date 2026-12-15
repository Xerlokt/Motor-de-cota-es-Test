import type { Catalogo } from "@/domain/types";
import { gravarAdicional, gravarBase, gravarPlano, gravarRegional, gravarServico, gravarTabela } from "./catalogo-escrita";
import type { SqlClient } from "./sql-client";

const TABELAS_DO_CATALOGO = [
  "faixa_mensalidades", "faixas", "tabelas", "lista_marcas", "listas_de_veiculos", "plano_servicos",
  "plano_adicionais", "plano_composicoes", "plano_regionais", "planos", "adicional_conflitos", "adicionais",
  "servicos", "categorias", "base_regionais", "bases", "regionais",
];

/** Substitui o catálogo inteiro pelo conteúdo informado (carga inicial a partir do dados.json). */
export async function seedCatalogo(sql: SqlClient, c: Catalogo): Promise<void> {
  await sql.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(hashtext('catalogo'))");
    for (const t of TABELAS_DO_CATALOGO) await tx.query(`delete from ${t}`);

    for (const [i, r] of c.regionais.entries()) await gravarRegional(tx, r, i);
    for (const [i, b] of c.bases.entries()) await gravarBase(tx, b, i);

    for (const [i, k] of c.categorias.entries())
      await tx.query("insert into categorias (id, nome, tipo_veiculo, desempate, posicao) values ($1,$2,$3,$4,$5)", [k.id, k.nome, k.tipo_veiculo, k.desempate, i]);

    for (const [i, s] of c.servicos.entries()) await gravarServico(tx, s, i);

    // Conflitos apontam para outros adicionais: primeiro cria todos, depois grava os conflitos.
    for (const [i, a] of c.adicionais.entries()) await gravarAdicional(tx, { ...a, conflita_com: [] }, i);
    for (const [i, a] of c.adicionais.entries()) await gravarAdicional(tx, a, i);

    for (const [i, p] of c.planos.entries()) await gravarPlano(tx, p, i);

    for (const [listaId, lista] of Object.entries(c.listas_de_veiculos)) {
      await tx.query("insert into listas_de_veiculos (id) values ($1)", [listaId]);
      for (const [categoria, marcas] of Object.entries(lista))
        for (const m of marcas)
          await tx.query(
            "insert into lista_marcas (lista_id, categoria_id, marca, ano_minimo, familias, versoes) values ($1,$2,$3,$4,$5,$6)",
            [listaId, categoria, m.marca, m.ano_minimo, JSON.stringify(m.familias), JSON.stringify(m.versoes)],
          );
    }

    for (const [i, t] of c.tabelas.entries()) await gravarTabela(tx, t, i);
  });
}
