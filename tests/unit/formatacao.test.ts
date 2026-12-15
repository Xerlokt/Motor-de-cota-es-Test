import { describe, it, expect } from "vitest";
import { bpsParaPercentual, centavosParaReais, percentualParaBps, reaisParaCentavos, slugify } from "@/presentation/formatacao";

describe("reaisParaCentavos", () => {
  it("formato brasileiro", () => {
    expect(reaisParaCentavos("249,99")).toBe(24_999);
    expect(reaisParaCentavos("1.249,99")).toBe(124_999);
    expect(reaisParaCentavos("R$ 77.829,00")).toBe(7_782_900);
    expect(reaisParaCentavos("50")).toBe(5_000);
    expect(reaisParaCentavos("0")).toBe(0);
    expect(reaisParaCentavos("0,5")).toBe(50);
    expect(reaisParaCentavos("  12,30 ")).toBe(1_230);
  });
  it("ponto decimal com 2 casas é decimal; ponto de milhar com 3 dígitos é milhar", () => {
    expect(reaisParaCentavos("249.99")).toBe(24_999);
    expect(reaisParaCentavos("1.500")).toBe(150_000);
    expect(reaisParaCentavos("1.500.000")).toBe(150_000_000);
  });
  it("sem erro de ponto flutuante", () => {
    expect(reaisParaCentavos("19,99")).toBe(1_999);
    expect(reaisParaCentavos("0,29")).toBe(29);
    expect(reaisParaCentavos("1.234.567,89")).toBe(123_456_789);
  });
  it("inválido vira null (nunca NaN nem valor chutado)", () => {
    for (const ruim of ["", "abc", "1,2,3", "12,345", "-5", "1e3", "R$", "12,", ",50", "99999999999999999999"]) {
      expect(reaisParaCentavos(ruim), ruim).toBeNull();
    }
  });
});

describe("centavosParaReais", () => {
  it("formata para o campo de edição", () => {
    expect(centavosParaReais(24_999)).toBe("249,99");
    expect(centavosParaReais(5_000)).toBe("50,00");
    expect(centavosParaReais(5)).toBe("0,05");
    expect(centavosParaReais(0)).toBe("0,00");
    expect(centavosParaReais(7_782_900)).toBe("77829,00");
  });
  it("vai e volta sem perder centavo", () => {
    for (const c of [0, 1, 99, 100, 24_999, 15_000_000]) expect(reaisParaCentavos(centavosParaReais(c))).toBe(c);
  });
});

describe("percentual <-> bps", () => {
  it("7% = 700 bps", () => {
    expect(percentualParaBps("7")).toBe(700);
    expect(percentualParaBps("7,5")).toBe(750);
    expect(percentualParaBps("12,34")).toBe(1_234);
    expect(percentualParaBps("100")).toBe(10_000);
    expect(bpsParaPercentual(700)).toBe("7");
    expect(bpsParaPercentual(750)).toBe("7,5");
    expect(bpsParaPercentual(1_234)).toBe("12,34");
  });
  it("inválido ou fora de 0 a 100 vira null", () => {
    for (const ruim of ["", "abc", "-1", "101", "7,555"]) expect(percentualParaBps(ruim), ruim).toBeNull();
  });
});

describe("slugify (id gerado a partir do nome)", () => {
  it("minúsculas, sem acento, separado por _", () => {
    expect(slugify("Carro reserva: +15 dias")).toBe("carro_reserva_15_dias");
    expect(slugify("  Centro-Oeste ")).toBe("centro_oeste");
    expect(slugify("Ação & Reação!")).toBe("acao_reacao");
    expect(slugify("Ligados 007")).toBe("ligados_007");
  });
  it("nome sem letra nem número dá vazio", () => {
    expect(slugify("!!!")).toBe("");
  });
  it("limita o tamanho", () => {
    expect(slugify("a".repeat(500)).length).toBeLessThanOrEqual(60);
  });
});

import { dataParaBR, hojeEmSaoPaulo } from "@/presentation/formatacao";

describe("datas (fuso de São Paulo)", () => {
  it("hoje usa o dia de São Paulo, não o de UTC", () => {
    expect(hojeEmSaoPaulo(new Date("2026-12-15T01:30:00Z"))).toBe("2026-12-14"); // 22:30 em SP
    expect(hojeEmSaoPaulo(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-15"); // 00:00 em SP
    expect(hojeEmSaoPaulo(new Date("2026-12-14T15:00:00Z"))).toBe("2026-12-14");
  });
  it("AAAA-MM-DD → DD/MM/AAAA", () => {
    expect(dataParaBR("2026-09-30")).toBe("30/09/2026");
    expect(dataParaBR(null)).toBe("sem fim");
  });
});
