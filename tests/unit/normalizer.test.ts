import { describe, it, expect } from "vitest";
import { normalize } from "@/domain/services/normalizer";

describe("normalize (R7)", () => {
  it("exemplos do playbook", () => {
    expect(normalize("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalize("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
  });
  it("tira acento e passa pra maiúscula", () => {
    expect(normalize("Citroën")).toBe("CITROEN");
    expect(normalize("Fusca ção")).toBe("FUSCACAO");
  });
  it("apaga tudo que não é letra ou número", () => {
    expect(normalize("T-Cross (Sense) 200/TSI")).toBe("TCROSSSENSE200TSI");
    expect(normalize("")).toBe("");
  });
});
