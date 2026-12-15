import type { Catalogo } from "@/domain/types";
import type { SqlClient } from "./sql-client";

const TABELAS_DO_CATALOGO = [
  "faixa_mensalidades", "faixas", "tabelas", "lista_marcas", "listas_de_veiculos", "plano_servicos",
  "plano_adicionais", "plano_composicoes", "plano_regionais", "planos", "adicional_conflitos", "adicionais",
  "servicos", "categorias", "base_regionais", "bases", "regionais",
];

/** Substitui o catálogo inteiro pelo conteúdo informado (carga inicial a partir do dados.json). */
export async function seedCatalogo(sql: SqlClient, c: Catalogo): Promise<void> {
  await sql.transaction(async (tx) => {
    for (const t of TABELAS_DO_CATALOGO) await tx.query(`delete from ${t}`);

    for (const [i, r] of c.regionais.entries())
      await tx.query("insert into regionais (id, nome, ufs, posicao) values ($1,$2,$3,$4)", [r.id, r.nome, JSON.stringify(r.ufs), i]);

    for (const [i, b] of c.bases.entries()) {
      await tx.query("insert into bases (id, nome, publico, posicao) values ($1,$2,$3,$4)", [b.id, b.nome, b.publico ?? null, i]);
      for (const [j, r] of b.regionais.entries())
        await tx.query("insert into base_regionais (base_id, regional_id, posicao) values ($1,$2,$3)", [b.id, r, j]);
    }

    for (const [i, k] of c.categorias.entries())
      await tx.query("insert into categorias (id, nome, tipo_veiculo, desempate, posicao) values ($1,$2,$3,$4,$5)", [k.id, k.nome, k.tipo_veiculo, k.desempate, i]);

    for (const [i, s] of c.servicos.entries())
      await tx.query("insert into servicos (id, nome, tipo, descricao, posicao) values ($1,$2,$3,$4,$5)", [s.id, s.nome, s.tipo ?? null, s.descricao ?? null, i]);

    for (const [i, a] of c.adicionais.entries())
      await tx.query("insert into adicionais (id, nome, preco_centavos, posicao) values ($1,$2,$3,$4)", [a.id, a.nome, a.preco_centavos, i]);
    for (const a of c.adicionais)
      for (const [j, o] of a.conflita_com.entries())
        await tx.query("insert into adicional_conflitos (adicional_id, conflita_com_id, posicao) values ($1,$2,$3)", [a.id, o, j]);

    for (const [i, p] of c.planos.entries()) {
      await tx.query("insert into planos (id, nome, descricao, tipo_veiculo, ordem, posicao) values ($1,$2,$3,$4,$5,$6)", [p.id, p.nome, p.descricao, p.tipo_veiculo, p.ordem, i]);
      for (const [j, r] of p.regionais.entries())
        await tx.query("insert into plano_regionais (plano_id, regional_id, posicao) values ($1,$2,$3)", [p.id, r, j]);
      for (const [regional, comp] of Object.entries(p.composicao)) {
        await tx.query("insert into plano_composicoes (plano_id, regional_id) values ($1,$2)", [p.id, regional]);
        for (const [j, s] of comp.servicos.entries())
          await tx.query("insert into plano_servicos (plano_id, regional_id, posicao, servico_id, detalhe) values ($1,$2,$3,$4,$5)", [p.id, regional, j, s.servico, s.detalhe ?? null]);
        for (const [j, a] of comp.adicionais.entries())
          await tx.query("insert into plano_adicionais (plano_id, regional_id, posicao, adicional_id, preco_centavos) values ($1,$2,$3,$4,$5)", [p.id, regional, j, a.adicional, a.preco_centavos]);
      }
    }

    for (const [listaId, lista] of Object.entries(c.listas_de_veiculos)) {
      await tx.query("insert into listas_de_veiculos (id) values ($1)", [listaId]);
      for (const [categoria, marcas] of Object.entries(lista))
        for (const m of marcas)
          await tx.query(
            "insert into lista_marcas (lista_id, categoria_id, marca, ano_minimo, familias, versoes) values ($1,$2,$3,$4,$5,$6)",
            [listaId, categoria, m.marca, m.ano_minimo, JSON.stringify(m.familias), JSON.stringify(m.versoes)],
          );
    }

    for (const [i, t] of c.tabelas.entries()) {
      await tx.query(
        "insert into tabelas (id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, posicao) values ($1,$2,$3,$4,$5,$6,$7,$8)",
        [t.id, t.regional, t.nome, t.vigente_de, t.vigente_ate, t.adesao_padrao_centavos, t.lista_de_veiculos, i],
      );
      for (const f of t.faixas) {
        const [{ id }] = await tx.query<{ id: string }>(
          `insert into faixas (tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
             participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
          [t.id, f.categoria, f.fipe_de_centavos, f.fipe_ate_centavos, f.adesao_centavos, f.participacao.tipo,
            f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
            f.participacao.tipo === "percentual" ? f.participacao.bps : null, f.cobra_rastreador],
        ) as [{ id: string }];
        for (const [plano, centavos] of Object.entries(f.mensalidades))
          await tx.query("insert into faixa_mensalidades (faixa_id, plano_id, centavos) values ($1,$2,$3)", [id, plano, centavos]);
      }
    }
  });
}
