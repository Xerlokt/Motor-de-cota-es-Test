import { describe, it, expect } from "vitest";
import { divRoundHalfUp, percentOf, applyDiscount } from "@/domain/money";

describe("money (R17 — meio centavo pra cima)", () => {
  it("divRoundHalfUp arredonda .5 pra cima", () => {
    expect(divRoundHalfUp(5, 2)).toBe(3);
    expect(divRoundHalfUp(4, 2)).toBe(2);
    expect(divRoundHalfUp(7, 3)).toBe(2);
    expect(divRoundHalfUp(0, 7)).toBe(0);
  });

  it("participação: 7% de R$ 25.801,50 = R$ 1.806,11", () => {
    expect(percentOf(2_580_150, 700)).toBe(180_611);
  });

  it("participação: 7% de R$ 77.829,00 = R$ 5.448,03", () => {
    expect(percentOf(7_782_900, 700)).toBe(544_803);
  });

  it("cupom: 10% em R$ 264,67 = R$ 238,20", () => {
    expect(applyDiscount(26_467, 10)).toBe(23_820);
  });

  it("cupom 0 não altera o valor", () => {
    expect(applyDiscount(26_467, 0)).toBe(26_467);
  });
});
