import { describe, it, expect } from "vitest";
import { resolveAdicionais } from "@/domain/services/adicionais";
import { calcularMensalidadeFinal, validarCupom } from "@/domain/services/desconto";
import type { Adicional, Composicao } from "@/domain/types";

const catalogo: Adicional[] = [
  { id: "a", nome: "A", preco_centavos: 5000, conflita_com: [] },
  { id: "b", nome: "B", preco_centavos: 9000, conflita_com: ["a"] },
  { id: "c", nome: "C", preco_centavos: 6000, conflita_com: [] },
  { id: "d", nome: "D", preco_centavos: 0, conflita_com: [] },
];
const composicao: Composicao = {
  servicos: [],
  adicionais: [
    { adicional: "a", preco_centavos: 5000 }, { adicional: "b", preco_centavos: 9000 },
    { adicional: "c", preco_centavos: 6000 },
  ],
};
const codeOf = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as { code: string }).code; } return null; };

describe("resolveAdicionais (R19–R21)", () => {
  it("R19: oferecidos = os da composição, com o preço da composição", () => {
    const r = resolveAdicionais(composicao, catalogo, ["c"]);
    expect(r.oferecidos.map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(r.marcados).toEqual([{ id: "c", nome: "C", preco_centavos: 6000 }]);
  });
  it("R19: adicional fora da composição é ignorado", () => {
    const r = resolveAdicionais(composicao, catalogo, ["d", "inexistente", "c"]);
    expect(r.marcados.map((m) => m.id)).toEqual(["c"]);
    expect(r.totalCentavos).toBe(6000);
  });
  it("R20: total soma os preços marcados; sem marcados = 0", () => {
    expect(resolveAdicionais(composicao, catalogo, ["a", "c"]).totalCentavos).toBe(11000);
    expect(resolveAdicionais(composicao, catalogo, []).totalCentavos).toBe(0);
  });
  it("marcado duas vezes conta uma só", () => {
    expect(resolveAdicionais(composicao, catalogo, ["a", "a"]).totalCentavos).toBe(5000);
  });
  it("R21: adicionais que se excluem → adicionais_conflitantes (em qualquer sentido)", () => {
    expect(codeOf(() => resolveAdicionais(composicao, catalogo, ["a", "b"]))).toBe("adicionais_conflitantes");
    expect(codeOf(() => resolveAdicionais(composicao, catalogo, ["b", "a"]))).toBe("adicionais_conflitantes");
  });
  it("R21: conflito com um adicional que não foi marcado não importa", () => {
    expect(codeOf(() => resolveAdicionais(composicao, catalogo, ["b", "c"]))).toBeNull();
  });
});

describe("desconto (R22, R24)", () => {
  it("validarCupom aceita vazio, 0, 5, 10, 15", () => {
    for (const ok of [undefined, 0, 5, 10, 15]) expect(codeOf(() => validarCupom(ok))).toBeNull();
  });
  it("validarCupom rejeita outros percentuais → entrada_invalida", () => {
    for (const ruim of [1, 7, 20, -5, 10.5, NaN]) expect(codeOf(() => validarCupom(ruim))).toBe("entrada_invalida");
  });
  it("final = (tabela + adicionais) × (100 − cupom) ÷ 100, meio centavo pra cima", () => {
    expect(calcularMensalidadeFinal(26_467, 0, 10)).toBe(23_820);
    expect(calcularMensalidadeFinal(15_094, 11_000, undefined)).toBe(26_094);
    expect(calcularMensalidadeFinal(10_000, 5_000, 15)).toBe(12_750);
  });
});
