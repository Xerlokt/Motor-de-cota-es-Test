import type { CatalogRepository } from "@/application/ports/catalog-repository";
import type {
  Adicional, Base, Catalogo, Categoria, Composicao, Faixa, ListaDeVeiculos, MarcaNaLista, Plano, Regional, Servico, Tabela, TipoVeiculo,
} from "@/domain/types";
import type { SqlClient } from "./sql-client";

type Linha = Record<string, any>;
const n = (v: unknown) => Number(v);
const opt = <K extends string, V>(chave: K, valor: V | null | undefined) => (valor === null || valor === undefined ? {} : ({ [chave]: valor } as Record<K, V>));

/** Lê o catálogo do banco e monta o mesmo objeto que o motor usa a partir do dados.json. */
export class SqlCatalogRepository implements CatalogRepository {
  constructor(private readonly sql: SqlClient) {}

  async carregar(): Promise<Catalogo> {
    const q = <T = Linha>(sql: string) => this.sql.query<T>(sql);
    const [regionais, bases, baseRegionais, categorias, servicos, adicionais, conflitos, planos, planoRegionais,
      composicoes, planoServicos, planoAdicionais, tabelas, faixas, mensalidades, marcas] = await Promise.all([
      q("select id, nome, ufs from regionais order by posicao"),
      q("select id, nome, publico from bases order by posicao"),
      q("select base_id, regional_id from base_regionais order by base_id, posicao"),
      q("select id, nome, tipo_veiculo, desempate from categorias order by posicao"),
      q("select id, nome, tipo, descricao from servicos order by posicao"),
      q("select id, nome, preco_centavos from adicionais order by posicao"),
      q("select adicional_id, conflita_com_id from adicional_conflitos order by adicional_id, posicao"),
      q("select id, nome, descricao, tipo_veiculo, ordem from planos order by posicao"),
      q("select plano_id, regional_id from plano_regionais order by plano_id, posicao"),
      q("select plano_id, regional_id from plano_composicoes order by plano_id, regional_id"),
      q("select plano_id, regional_id, servico_id, detalhe from plano_servicos order by plano_id, regional_id, posicao"),
      q("select plano_id, regional_id, adicional_id, preco_centavos from plano_adicionais order by plano_id, regional_id, posicao"),
      q("select id, regional_id, nome, vigente_de::text as vigente_de, vigente_ate::text as vigente_ate, adesao_padrao_centavos, lista_id from tabelas order by posicao"),
      q("select id, tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador from faixas order by id"),
      q("select faixa_id, plano_id, centavos from faixa_mensalidades order by faixa_id, plano_id"),
      q("select lista_id, categoria_id, marca, ano_minimo, familias, versoes from lista_marcas order by id"),
    ]);

    const agrupar = (linhas: Linha[], chave: string | ((l: Linha) => string)) => {
      const k = typeof chave === "string" ? (l: Linha) => String(l[chave]) : chave;
      const m = new Map<string, Linha[]>();
      for (const l of linhas) {
        const lista = m.get(k(l)) ?? [];
        lista.push(l);
        m.set(k(l), lista);
      }
      return m;
    };
    const porComposicao = (l: Linha) => `${l.plano_id}|${l.regional_id}`;

    const basesPorId = agrupar(baseRegionais, "base_id");
    const confPorAd = agrupar(conflitos, "adicional_id");
    const regsPorPlano = agrupar(planoRegionais, "plano_id");
    const compPorPlano = agrupar(composicoes, "plano_id");
    const svcPorComp = agrupar(planoServicos, porComposicao);
    const adPorComp = agrupar(planoAdicionais, porComposicao);
    const faixasPorTabela = agrupar(faixas, "tabela_id");
    const mensPorFaixa = agrupar(mensalidades, "faixa_id");

    return {
      regionais: regionais.map((r): Regional => ({ id: r.id, nome: r.nome, ufs: r.ufs })),
      bases: bases.map((b): Base => ({
        id: b.id, nome: b.nome, ...opt("publico", b.publico), regionais: (basesPorId.get(b.id) ?? []).map((x) => x.regional_id),
      })),
      categorias: categorias.map((c): Categoria => ({ id: c.id, nome: c.nome, tipo_veiculo: c.tipo_veiculo as TipoVeiculo, desempate: n(c.desempate) })),
      servicos: servicos.map((s): Servico => ({ id: s.id, nome: s.nome, ...opt("tipo", s.tipo), ...opt("descricao", s.descricao) })),
      adicionais: adicionais.map((a): Adicional => ({
        id: a.id, nome: a.nome, preco_centavos: n(a.preco_centavos), conflita_com: (confPorAd.get(a.id) ?? []).map((x) => x.conflita_com_id),
      })),
      planos: planos.map((p): Plano => {
        const composicao: Record<string, Composicao> = {};
        for (const c of compPorPlano.get(p.id) ?? []) {
          const k = `${p.id}|${c.regional_id}`;
          composicao[c.regional_id] = {
            servicos: (svcPorComp.get(k) ?? []).map((s) => ({ servico: s.servico_id, ...opt("detalhe", s.detalhe) })),
            adicionais: (adPorComp.get(k) ?? []).map((a) => ({ adicional: a.adicional_id, preco_centavos: n(a.preco_centavos) })),
          };
        }
        return {
          id: p.id, nome: p.nome, descricao: p.descricao, tipo_veiculo: p.tipo_veiculo as TipoVeiculo, ordem: n(p.ordem),
          regionais: (regsPorPlano.get(p.id) ?? []).map((x) => x.regional_id), composicao,
        };
      }),
      tabelas: tabelas.map((t): Tabela => {
        const fx: Faixa[] = (faixasPorTabela.get(t.id) ?? []).map((f) => ({
          categoria: f.categoria_id, fipe_de_centavos: n(f.fipe_de_centavos), fipe_ate_centavos: n(f.fipe_ate_centavos),
          adesao_centavos: f.adesao_centavos === null ? null : n(f.adesao_centavos),
          participacao: f.participacao_tipo === "fixa"
            ? { tipo: "fixa", centavos: n(f.participacao_centavos) }
            : { tipo: "percentual", bps: n(f.participacao_bps) },
          cobra_rastreador: Boolean(f.cobra_rastreador),
          mensalidades: Object.fromEntries((mensPorFaixa.get(String(f.id)) ?? []).map((m) => [m.plano_id, n(m.centavos)])),
        }));
        const teto: Record<string, number> = {};
        for (const f of fx) teto[f.categoria] = Math.max(teto[f.categoria] ?? 0, f.fipe_ate_centavos); // R11
        return {
          id: t.id, regional: t.regional_id, nome: t.nome, vigente_de: t.vigente_de, vigente_ate: t.vigente_ate ?? null,
          adesao_padrao_centavos: n(t.adesao_padrao_centavos), lista_de_veiculos: t.lista_id, teto_centavos: teto, faixas: fx,
        };
      }),
      listas_de_veiculos: marcas.reduce<Record<string, ListaDeVeiculos>>((acc, m) => {
        const lista = (acc[m.lista_id] ??= {});
        (lista[m.categoria_id] ??= []).push({
          marca: m.marca, ano_minimo: m.ano_minimo === null ? null : n(m.ano_minimo), familias: m.familias, versoes: m.versoes,
        } satisfies MarcaNaLista);
        return acc;
      }, {}),
    };
  }
}
