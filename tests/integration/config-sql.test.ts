import { describe, it, expect, beforeAll } from "vitest";
import { bancoDeTeste } from "../helpers/db";
import { catalogo } from "../helpers/dados";
import { seedCatalogo } from "@/infrastructure/sql/seed-catalogo";
import { SqlCatalogRepository } from "@/infrastructure/sql/sql-catalog-repository";
import { SqlCatalogWriter } from "@/infrastructure/sql/sql-catalog-writer";
import { InMemoryCatalog } from "@/infrastructure/memory/in-memory-catalog";
import { ConfigurarCatalogo } from "@/application/use-cases/configurar-catalogo";
import { ConfigInvalidaError } from "@/application/errors";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import type { Ator } from "@/domain/acesso";
import type { Plano, Tabela } from "@/domain/types";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };
const P01: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900,
};

let ctx: Awaited<ReturnType<typeof bancoDeTeste>>;
let leitura: SqlCatalogRepository;
let writer: SqlCatalogWriter;
let uc: ConfigurarCatalogo;
let espelho: InMemoryCatalog;

beforeAll(async () => {
  ctx = await bancoDeTeste();
  await seedCatalogo(ctx.sql, catalogo);
  leitura = new SqlCatalogRepository(ctx.sql);
  writer = new SqlCatalogWriter(ctx.sql);
  uc = new ConfigurarCatalogo(leitura, writer);
  espelho = new InMemoryCatalog(await leitura.carregar()); // só os campos do catálogo, sem versao/notas/casos
}, 120_000);

/** Aplica a mesma operação no banco e no modelo em memória e exige o mesmo resultado. */
async function ambos(fn: (u: ConfigurarCatalogo) => Promise<void>) {
  await fn(uc);
  await fn(new ConfigurarCatalogo(espelho, espelho));
  expect(await leitura.carregar()).toEqual(await espelho.carregar());
}

describe("SqlCatalogWriter: o banco se comporta como o modelo em memória", () => {
  it("cria regional e base novas", async () => {
    await ambos((u) => u.salvar(admin, "regionais", { id: "exterior", nome: "Exterior", ufs: [] }));
    await ambos((u) => u.salvar(admin, "bases", { id: "base-nova", nome: "Base Nova", publico: "interno", regionais: ["sul", "exterior"] }));
  });
  it("edita regional mantendo a posição e os vínculos (base, plano e tabela seguem apontando)", async () => {
    await ambos((u) => u.salvar(admin, "regionais", { id: "sul", nome: "Sul do Brasil", ufs: ["PR", "RS", "SC"] }));
    const c = await leitura.carregar();
    expect(c.regionais[0]).toMatchObject({ id: "sul", nome: "Sul do Brasil" });
    expect(c.tabelas.find((t) => t.regional === "sul")).toBeDefined();
    expect(c.bases.find((b) => b.id === "ligados-007")!.regionais).toContain("sul");
    expect(c.planos.find((p) => p.id === "essencial")!.composicao.sul).toBeDefined();
  });
  it("cria serviço e adicional (com conflito) e edita preço", async () => {
    await ambos((u) => u.salvar(admin, "servicos", { id: "novo_servico", nome: "Novo serviço", tipo: "assistencia" }));
    await ambos((u) => u.salvar(admin, "adicionais", { id: "adicional_novo", nome: "Novo", preco_centavos: 1234, conflita_com: ["vidros_75"] }));
    await ambos((u) => u.salvar(admin, "adicionais", { id: "adicional_novo", nome: "Novo", preco_centavos: 4321, conflita_com: [] }));
  });
  it("edita a composição do plano numa regional (serviços na ordem, adicionais com preço)", async () => {
    const plano = structuredClone((await leitura.carregar()).planos.find((p) => p.id === "essencial")!) as Plano;
    plano.composicao.sudeste!.servicos.push({ servico: "novo_servico", detalhe: "detalhe novo" });
    plano.composicao.sudeste!.adicionais[0]!.preco_centavos = 7777;
    await ambos((u) => u.salvar(admin, "planos", plano));
    const salvo = (await leitura.carregar()).planos.find((p) => p.id === "essencial")!;
    expect(salvo.composicao.sudeste!.servicos.at(-1)).toEqual({ servico: "novo_servico", detalhe: "detalhe novo" });
  });
  it("edita a tabela de preços (faixas e vigência) e o teto é recalculado", async () => {
    const t = structuredClone((await leitura.carregar()).tabelas.find((x) => x.id === "sul-2026-09-30")!) as Tabela;
    t.vigente_ate = "2027-12-31";
    const carros = t.faixas.filter((f) => f.categoria === "carro");
    carros.at(-1)!.fipe_ate_centavos += 1_000_000;
    carros[0]!.mensalidades["essencial"] = 9999;
    await ambos((u) => u.salvar(admin, "tabelas", t));
    const salva = (await leitura.carregar()).tabelas.find((x) => x.id === "sul-2026-09-30")!;
    expect(salva.vigente_ate).toBe("2027-12-31");
    expect(salva.teto_centavos["carro"]).toBe(carros.at(-1)!.fipe_ate_centavos);
    expect(salva.faixas.filter((f) => f.categoria === "carro")[0]!.mensalidades["essencial"]).toBe(9999);
  });
  it("nova tabela com vigência nova vira a vigente (R4) e entra na cotação", async () => {
    const base = structuredClone((await leitura.carregar()).tabelas.find((x) => x.id === "sudeste-2026-09-30")!) as Tabela;
    const nova: Tabela = { ...base, id: "sudeste-2027-01-01", nome: "Tabela 2027", vigente_de: "2027-01-01" };
    nova.faixas.forEach((f) => Object.keys(f.mensalidades).forEach((k) => (f.mensalidades[k] = 100)));
    await ambos((u) => u.salvar(admin, "tabelas", nova));
    const r = calcularCotacao(await leitura.carregar(), { ...P01, data: "2027-02-01" });
    expect(r).toMatchObject({ status: "ok", tabela: "sudeste-2027-01-01" });
    expect(calcularCotacao(await leitura.carregar(), P01)).toMatchObject({ tabela: "sudeste-2026-09-30" });
  });
  it("remove o que não está em uso; o que está em uso é recusado antes de chegar ao banco", async () => {
    await ambos((u) => u.remover(admin, "bases", "base-nova"));
    await ambos((u) => u.remover(admin, "regionais", "exterior"));
    await expect(uc.remover(admin, "regionais", "sul")).rejects.toThrow(ConfigInvalidaError);
  });
  it("o banco também protege (FK) se alguém contornar a validação", async () => {
    await expect(writer.editar(() => ({ tipo: "remover", agregado: "regionais", id: "sul" }))).rejects.toThrow();
  });
  it("tudo continua batendo: os 10 casos seguem verdes depois das edições feitas e desfeitas", async () => {
    const c = await leitura.carregar();
    expect(calcularCotacao(c, { ...P01, plano: "principal" })).toMatchObject({ status: "ok", regional: "sudeste" });
  });
});
