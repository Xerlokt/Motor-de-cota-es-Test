import type { Adicional, Base, Plano, Regional, Servico, Tabela } from "@/domain/types";
import type { SqlClient } from "./sql-client";

/**
 * Gravação de cada agregado do catálogo, compartilhada pelo seed e pela Configuração.
 * Cria ou atualiza a linha principal (sem apagá-la, para não derrubar quem aponta para ela)
 * e substitui só os filhos. `posicao` nula = vai para o fim da lista; atualização mantém a posição.
 */
type Tx = SqlClient;
const fim = (tabela: string) => `(select coalesce(max(posicao) + 1, 0) from ${tabela})`;

export async function gravarRegional(tx: Tx, r: Regional, posicao: number | null = null) {
  await tx.query(
    `insert into regionais (id, nome, ufs, posicao) values ($1,$2,$3, coalesce($4::int, ${fim("regionais")}))
     on conflict (id) do update set nome = excluded.nome, ufs = excluded.ufs`,
    [r.id, r.nome, JSON.stringify(r.ufs), posicao],
  );
}

export async function gravarBase(tx: Tx, b: Base, posicao: number | null = null) {
  await tx.query(
    `insert into bases (id, nome, publico, posicao) values ($1,$2,$3, coalesce($4::int, ${fim("bases")}))
     on conflict (id) do update set nome = excluded.nome, publico = excluded.publico`,
    [b.id, b.nome, b.publico ?? null, posicao],
  );
  await tx.query("delete from base_regionais where base_id = $1", [b.id]);
  for (const [j, r] of b.regionais.entries())
    await tx.query("insert into base_regionais (base_id, regional_id, posicao) values ($1,$2,$3)", [b.id, r, j]);
}

export async function gravarServico(tx: Tx, s: Servico, posicao: number | null = null) {
  await tx.query(
    `insert into servicos (id, nome, tipo, descricao, posicao) values ($1,$2,$3,$4, coalesce($5::int, ${fim("servicos")}))
     on conflict (id) do update set nome = excluded.nome, tipo = excluded.tipo, descricao = excluded.descricao`,
    [s.id, s.nome, s.tipo ?? null, s.descricao ?? null, posicao],
  );
}

export async function gravarAdicional(tx: Tx, a: Adicional, posicao: number | null = null) {
  await tx.query(
    `insert into adicionais (id, nome, preco_centavos, posicao) values ($1,$2,$3, coalesce($4::int, ${fim("adicionais")}))
     on conflict (id) do update set nome = excluded.nome, preco_centavos = excluded.preco_centavos`,
    [a.id, a.nome, a.preco_centavos, posicao],
  );
  await tx.query("delete from adicional_conflitos where adicional_id = $1", [a.id]);
  for (const [j, o] of a.conflita_com.entries())
    await tx.query("insert into adicional_conflitos (adicional_id, conflita_com_id, posicao) values ($1,$2,$3)", [a.id, o, j]);
}

export async function gravarPlano(tx: Tx, p: Plano, posicao: number | null = null) {
  await tx.query(
    `insert into planos (id, nome, descricao, tipo_veiculo, ordem, posicao) values ($1,$2,$3,$4,$5, coalesce($6::int, ${fim("planos")}))
     on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, tipo_veiculo = excluded.tipo_veiculo, ordem = excluded.ordem`,
    [p.id, p.nome, p.descricao, p.tipo_veiculo, p.ordem, posicao],
  );
  await tx.query("delete from plano_regionais where plano_id = $1", [p.id]);
  await tx.query("delete from plano_composicoes where plano_id = $1", [p.id]); // apaga serviços e adicionais por cascata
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

export async function gravarTabela(tx: Tx, t: Tabela, posicao: number | null = null) {
  await tx.query(
    `insert into tabelas (id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, posicao)
     values ($1,$2,$3,$4,$5,$6,$7, coalesce($8::int, ${fim("tabelas")}))
     on conflict (id) do update set regional_id = excluded.regional_id, nome = excluded.nome, vigente_de = excluded.vigente_de,
       vigente_ate = excluded.vigente_ate, adesao_padrao_centavos = excluded.adesao_padrao_centavos, lista_id = excluded.lista_id`,
    [t.id, t.regional, t.nome, t.vigente_de, t.vigente_ate, t.adesao_padrao_centavos, t.lista_de_veiculos, posicao],
  );
  await tx.query("delete from faixas where tabela_id = $1", [t.id]); // apaga as mensalidades por cascata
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
