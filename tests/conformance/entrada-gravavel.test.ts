import { describe, it, expect } from "vitest";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import { GerarCotacao } from "@/application/use-cases/gerar-cotacao";
import { InMemoryCatalogRepository } from "@/infrastructure/memory/in-memory-catalog-repository";
import { InMemoryCotacaoRepository } from "@/infrastructure/memory/in-memory-cotacao-repository";
import { catalogo } from "../helpers/dados";

const base: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900,
};
const run = (extra: Record<string, unknown>) => calcularCotacao(catalogo, { ...base, ...extra } as CotacaoEntrada);
const invalida = (extra: Record<string, unknown>) => expect(run(extra)).toMatchObject({ status: "erro", code: "entrada_invalida" });

describe("entrada que o banco não aguentaria é rejeitada antes de gravar (R26)", () => {
  it("ano_modelo: inteiro entre 1900 e 2100", () => {
    for (const ano of [2018.5, 1e12, 1899, 2101, -1, "2018"]) invalida({ ano_modelo: ano });
    expect(run({ ano_modelo: 1900 }).status).not.toBe("erro");
    expect(run({ ano_modelo: 2100 }).status).not.toBe("erro");
  });
  it("valor_fipe_centavos: inteiro seguro", () => {
    invalida({ valor_fipe_centavos: 1e20 });
    invalida({ valor_fipe_centavos: 2 ** 60 });
    invalida({ valor_fipe_centavos: Number.MAX_SAFE_INTEGER + 1 });
  });
  it("texto sem caractere nulo (Postgres recusa \u0000)", () => {
    invalida({ marca: "Hy\u0000undai" });
    invalida({ modelo: "Creta\u0000" });
    invalida({ uf: "S\u0000P" });
  });
  it("cupom e adesão continuam validados", () => {
    invalida({ cupom_pct: 7 });
    invalida({ adesoes: { principal: 1.5 } });
  });
});

describe("GerarCotacao valida quem cotou e a placa", () => {
  const novo = () => new GerarCotacao(new InMemoryCatalogRepository(catalogo), new InMemoryCotacaoRepository(), { agora: () => new Date() });
  it("usuario.id precisa ser uuid", async () => {
    expect(await novo().execute({ entrada: base, usuario: { id: "abc", nome: "X" } })).toMatchObject({ ok: false, erro: { code: "entrada_invalida" } });
  });
  it("placa com caractere nulo é recusada", async () => {
    const r = await novo().execute({ entrada: base, usuario: { id: "11111111-1111-4111-8111-111111111111", nome: "X" }, placa: "AB\u0000C" });
    expect(r).toMatchObject({ ok: false, erro: { code: "entrada_invalida" } });
  });
});
