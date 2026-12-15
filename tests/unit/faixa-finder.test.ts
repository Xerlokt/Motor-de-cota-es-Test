import { describe, it, expect } from "vitest";
import { findFaixa } from "@/domain/services/faixa-finder";
import type { Faixa, Tabela } from "@/domain/types";

const faixa = (categoria: string, de: number, ate: number): Faixa => ({
  categoria, fipe_de_centavos: de, fipe_ate_centavos: ate, adesao_centavos: null,
  participacao: { tipo: "fixa", centavos: 1 }, cobra_rastreador: false, mensalidades: { essencial: 1 },
});
const tabela: Tabela = {
  id: "t", regional: "sul", nome: "t", vigente_de: "2026-01-01", vigente_ate: null,
  adesao_padrao_centavos: 24999, lista_de_veiculos: "t", teto_centavos: {},
  faixas: [faixa("carro", 0, 1_500_000), faixa("carro", 1_500_001, 2_500_000), faixa("moto", 0, 800_000)],
};

describe("findFaixa (R10, R11)", () => {
  it("as duas pontas pertencem à faixa", () => {
    const f = (v: number) => findFaixa(tabela, "carro", v);
    expect(f(1_500_000)).toMatchObject({ status: "ok", faixa: { fipe_ate_centavos: 1_500_000 } });
    expect(f(1_500_001)).toMatchObject({ status: "ok", faixa: { fipe_de_centavos: 1_500_001 } });
    expect(f(0)).toMatchObject({ status: "ok", faixa: { fipe_de_centavos: 0 } });
    expect(f(2_500_000)).toMatchObject({ status: "ok" });
  });
  it("só considera faixas da categoria", () => {
    expect(findFaixa(tabela, "moto", 800_000)).toMatchObject({ status: "ok", faixa: { categoria: "moto" } });
    expect(findFaixa(tabela, "moto", 800_001)).toEqual({ status: "fora", motivo: "acima_do_teto", tetoCentavos: 800_000 });
  });
  it("R11: acima do teto → fora, informando o teto (nunca cota pelo teto)", () => {
    expect(findFaixa(tabela, "carro", 2_500_001)).toEqual({ status: "fora", motivo: "acima_do_teto", tetoCentavos: 2_500_000 });
  });
  it("R10: categoria sem faixa na tabela → sem_faixa", () => {
    expect(findFaixa(tabela, "van", 1_000)).toEqual({ status: "fora", motivo: "sem_faixa" });
    expect(findFaixa(tabela, "caminhao", 1_000)).toEqual({ status: "fora", motivo: "sem_faixa" });
  });
});
