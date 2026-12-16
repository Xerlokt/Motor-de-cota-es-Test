import { describe, it, expect, beforeEach } from "vitest";
import { Negociacoes } from "@/application/use-cases/negociacoes";
import { CotarNegociacao } from "@/application/use-cases/cotar-negociacao";
import { Painel } from "@/application/use-cases/painel";
import { AcessoNegadoError, NaoAutenticadoError } from "@/application/errors";
import { InMemoryNegociacaoRepository } from "@/infrastructure/memory/in-memory-negociacao-repository";
import { InMemoryCatalogRepository } from "@/infrastructure/memory/in-memory-catalog-repository";
import { InMemoryCotacaoRepository } from "@/infrastructure/memory/in-memory-cotacao-repository";
import type { Ator } from "@/domain/acesso";
import type { NovaNegociacao } from "@/domain/negociacao";
import { catalogo } from "../helpers/dados";

const ana: Ator = { id: "11111111-1111-4111-8111-111111111111", nome: "Ana", papel: "vendedor", ativo: true };
const beto: Ator = { id: "22222222-2222-4222-8222-222222222222", nome: "Beto", papel: "vendedor", ativo: true };
const adm: Ator = { id: "33333333-3333-4333-8333-333333333333", nome: "Admin", papel: "admin", ativo: true };
const creta = (nome: string): NovaNegociacao => ({
  cliente: { nome, celular: "11999990000" },
  veiculo: { tipo: "carro", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "SP" },
});
const base = catalogo.bases[0]!.id;

let agora: Date;
let negs: InMemoryNegociacaoRepository, cotacoes: InMemoryCotacaoRepository;
let neg: Negociacoes, cotar: CotarNegociacao, painel: Painel;
const clock = { agora: () => agora };

beforeEach(() => {
  agora = new Date("2026-12-16T15:00:00.000Z");
  negs = new InMemoryNegociacaoRepository();
  cotacoes = new InMemoryCotacaoRepository();
  neg = new Negociacoes(negs, clock);
  cotar = new CotarNegociacao(negs, new InMemoryCatalogRepository(structuredClone(catalogo)), cotacoes, clock);
  painel = new Painel(negs, cotacoes, clock);
});

describe("Painel.cotacoes (histórico)", () => {
  it("vendedor vê só as cotações das suas negociações; admin vê todas", async () => {
    const a = await neg.criar(ana, creta("Maria Souza"));
    const b = await neg.criar(beto, creta("João Lima"));
    await cotar.gerar(ana, a.id, { base });
    await cotar.gerar(beto, b.id, { base });
    const deAna = await painel.cotacoes(ana);
    expect(deAna).toHaveLength(1);
    expect(deAna[0]).toMatchObject({ cliente_nome: "Maria Souza", negociacao_numero: a.numero });
    expect(await painel.cotacoes(beto)).toHaveLength(1);
    expect(await painel.cotacoes(adm)).toHaveLength(2);
  });
  it("mais nova primeiro; anônimo e desativado não veem", async () => {
    const a = await neg.criar(ana, creta("Maria"));
    await cotar.gerar(ana, a.id, { base });
    await cotar.gerar(ana, a.id, { base, cupom_pct: 10 });
    expect((await painel.cotacoes(ana)).map((l) => l.cotacao.numero)).toEqual([2, 1]);
    await expect(painel.cotacoes(null)).rejects.toThrow(NaoAutenticadoError);
    await expect(painel.cotacoes({ ...ana, ativo: false })).rejects.toThrow(AcessoNegadoError);
  });
  it("traz o resumo para a lista: plano escolhido e se está vencida", async () => {
    const a = await neg.criar(ana, creta("Maria"));
    await cotar.gerar(ana, a.id, { base, plano: catalogo.planos[0]!.id });
    const [l] = await painel.cotacoes(ana);
    expect(l!.escolhido?.mensalidade_final_centavos).toBeGreaterThan(0);
    expect(l!.vencida).toBe(false);
    agora = new Date("2026-12-30T15:00:00.000Z");
    expect((await painel.cotacoes(ana))[0]!.vencida).toBe(true);
  });
});

describe("Painel.resumo (início)", () => {
  it("conta abertas por etapa, cotações de hoje e vendas de hoje e do mês, só do vendedor", async () => {
    const a1 = await neg.criar(ana, creta("A1"));
    const a2 = await neg.criar(ana, creta("A2"));
    const a3 = await neg.criar(ana, creta("A3"));
    const a4 = await neg.criar(ana, creta("A4"));
    const b1 = await neg.criar(beto, creta("B1"));
    await cotar.gerar(ana, a1.id, { base });
    await cotar.gerar(ana, a1.id, { base });
    await cotar.gerar(beto, b1.id, { base });
    await neg.mover(ana, a2.id, "venda");
    await neg.mover(ana, a3.id, "perdida", "preço");
    await neg.mover(ana, a4.id, "em_negociacao");

    const r = await painel.resumo(ana);
    expect(r.abertas).toBe(2); // a1 (cotação) e a4 (em negociação)
    expect(r.por_etapa).toMatchObject({ novo_lead: 0, cotacao: 1, em_negociacao: 1, venda: 1, perdida: 1 });
    expect(r.cotacoes_hoje).toBe(2);
    expect(r.vendas_hoje).toBe(1);
    expect(r.vendas_mes).toBe(1);

    const todos = await painel.resumo(adm);
    expect(todos.abertas).toBe(3);
    expect(todos.cotacoes_hoje).toBe(3);
  });
  it("venda de outro dia do mês só conta no mês; de outro mês não conta; o dia é o de São Paulo", async () => {
    const x = await neg.criar(ana, creta("X"));
    const y = await neg.criar(ana, creta("Y"));
    agora = new Date("2026-12-05T15:00:00.000Z"); await neg.mover(ana, x.id, "venda");
    agora = new Date("2026-11-30T15:00:00.000Z"); await neg.mover(ana, y.id, "venda");
    agora = new Date("2026-12-17T01:30:00.000Z"); // 16/12 22:30 em SP
    const r = await painel.resumo(ana);
    expect(r).toMatchObject({ vendas_hoje: 0, vendas_mes: 1 });
    const z = await neg.criar(ana, creta("Z"));
    await neg.mover(ana, z.id, "venda");
    expect(await painel.resumo(ana)).toMatchObject({ vendas_hoje: 1, vendas_mes: 2 });
  });
  it("sem dados: tudo zero", async () => {
    expect(await painel.resumo(ana)).toMatchObject({ abertas: 0, cotacoes_hoje: 0, vendas_hoje: 0, vendas_mes: 0 });
  });
  it("regra: cotação feita por admin numa negociação do vendedor aparece para o dono; vendedor não vê cotação de negociação alheia", async () => {
    const a = await neg.criar(ana, creta("Maria"));
    const r = await cotar.gerar(adm, a.id, { base });
    expect(r.ok).toBe(true);
    expect(await painel.cotacoes(ana)).toHaveLength(1);
    expect(await painel.cotacoes(beto)).toHaveLength(0);
  });
  it("validade: no dia 22 (SP) ainda vale, mesmo que em UTC já seja dia 23", async () => {
    const a = await neg.criar(ana, creta("Maria"));
    await cotar.gerar(ana, a.id, { base }); // 16/12 -> vale até 23/12
    agora = new Date("2026-12-24T02:30:00.000Z"); // 23/12 23:30 em SP
    expect((await painel.cotacoes(ana))[0]!.vencida).toBe(false);
    agora = new Date("2026-12-24T03:00:00.000Z"); // 24/12 00:00 em SP
    expect((await painel.cotacoes(ana))[0]!.vencida).toBe(true);
  });
  it("virada de mês em SP: venda de 31/12 22:30 não conta em janeiro", async () => {
    const x = await neg.criar(ana, creta("X"));
    agora = new Date("2027-01-01T01:30:00.000Z"); // 31/12 22:30 SP
    await neg.mover(ana, x.id, "venda");
    agora = new Date("2027-01-01T04:00:00.000Z"); // 01/01 01:00 SP
    expect(await painel.resumo(ana)).toMatchObject({ vendas_hoje: 0, vendas_mes: 0 });
  });
});
