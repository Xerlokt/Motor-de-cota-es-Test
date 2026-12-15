import { describe, it, expect } from "vitest";
import { adesaoDeTabela, calcularParticipacao } from "@/domain/services/precificacao";
import type { Faixa, Tabela } from "@/domain/types";

const base = { categoria: "carro", fipe_de_centavos: 0, fipe_ate_centavos: 1, cobra_rastreador: false, mensalidades: {} };
const tabela = { adesao_padrao_centavos: 24999 } as Tabela;

describe("adesaoDeTabela (R14)", () => {
  it("usa a adesão da faixa quando existe", () => {
    const f: Faixa = { ...base, adesao_centavos: 19900, participacao: { tipo: "fixa", centavos: 1 } };
    expect(adesaoDeTabela(f, tabela)).toBe(19900);
  });
  it("cai na adesão padrão da tabela quando a faixa não tem", () => {
    const f: Faixa = { ...base, adesao_centavos: null, participacao: { tipo: "fixa", centavos: 1 } };
    expect(adesaoDeTabela(f, tabela)).toBe(24999);
  });
  it("adesão da faixa igual a zero é válida (não cai no padrão)", () => {
    const f: Faixa = { ...base, adesao_centavos: 0, participacao: { tipo: "fixa", centavos: 1 } };
    expect(adesaoDeTabela(f, tabela)).toBe(0);
  });
});

describe("calcularParticipacao (R15, R17)", () => {
  it("fixa: devolve o valor em centavos", () => {
    expect(calcularParticipacao({ tipo: "fixa", centavos: 150_000 }, 1_500_000))
      .toEqual({ tipo: "fixa", bps: null, valor_centavos: 150_000 });
  });
  it("percentual: 7% de R$ 77.829,00 = R$ 5.448,03", () => {
    expect(calcularParticipacao({ tipo: "percentual", bps: 700 }, 7_782_900))
      .toEqual({ tipo: "percentual", bps: 700, valor_centavos: 544_803 });
  });
  it("percentual: arredonda meio centavo pra cima (R$ 25.801,50 → R$ 1.806,11)", () => {
    expect(calcularParticipacao({ tipo: "percentual", bps: 700 }, 2_580_150).valor_centavos).toBe(180_611);
  });
});
