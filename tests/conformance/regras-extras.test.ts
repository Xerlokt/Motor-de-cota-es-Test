import { describe, it, expect } from "vitest";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import { catalogo } from "../helpers/dados";

const P01: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900,
};
const com = (extra: Partial<CotacaoEntrada>) => calcularCotacao(catalogo, { ...P01, ...extra });
const ok = (r: ReturnType<typeof com>) => { if (r.status !== "ok") throw new Error(`esperava ok, veio ${JSON.stringify(r)}`); return r; };
const plano = (r: ReturnType<typeof com>, id: string) => ok(r).planos.find((p) => p.plano === id)!;

describe("erros (R1–R4, R13, R21, R22)", () => {
  it("R2: base com várias regionais e sem UF → uf_obrigatoria", () => {
    expect(com({ uf: undefined })).toMatchObject({ status: "erro", code: "uf_obrigatoria", message: "Escolha o estado de circulação" });
  });
  it("R1: UF desconhecida → uf_sem_regional; minúscula funciona", () => {
    expect(com({ uf: "XX" })).toMatchObject({ code: "uf_sem_regional" });
    expect(ok(com({ uf: "sp" })).regional).toBe("sudeste");
  });
  it("R3: base inexistente → base_inexistente", () => {
    expect(com({ base: "nao-existe" })).toMatchObject({ code: "base_inexistente" });
  });
  it("R4: data sem tabela vigente → sem_tabela_vigente", () => {
    expect(com({ data: "2026-01-01" })).toMatchObject({ code: "sem_tabela_vigente" });
  });
  it("R13: plano que não apareceu → plano_indisponivel", () => {
    expect(com({ plano: "motocicleta" })).toMatchObject({ code: "plano_indisponivel" });
  });
  it("R22: cupom diferente de 5/10/15 → entrada_invalida", () => {
    expect(com({ cupom_pct: 7 })).toMatchObject({ code: "entrada_invalida" });
  });
  it("entradas absurdas → entrada_invalida, sem lançar exceção", () => {
    expect(com({ valor_fipe_centavos: -1 })).toMatchObject({ code: "entrada_invalida" });
    expect(com({ valor_fipe_centavos: 100.5 })).toMatchObject({ code: "entrada_invalida" });
    expect(com({ data: "14/12/2026" })).toMatchObject({ code: "entrada_invalida" });
    expect(com({ adesoes: { essencial: -1 } })).toMatchObject({ code: "entrada_invalida" });
  });
});

describe("adicionais, cupom e adesão (R19–R24)", () => {
  it("R22: cupom incide sobre mensalidade + adicionais, nunca sobre adesão/participação", () => {
    const r = com({ plano: "essencial", cupom_pct: 10, adicionais: { essencial: ["vidros_75"] } });
    const e = plano(r, "essencial");
    expect(e.mensalidade_original_centavos).toBe(27_505);
    expect(e.adicionais_centavos).toBe(6_000);
    expect(e.mensalidade_final_centavos).toBe(30_155); // (27505+6000)×0,9 = 30154,5 → meio centavo pra cima (R17)
    expect(e.adesao_final_centavos).toBe(24_999);
    expect(ok(r).participacao.valor_centavos).toBe(544_803);
  });
  it("R22: cupom vale para todos os planos", () => {
    const r = com({ cupom_pct: 5 });
    for (const p of ok(r).planos) expect(p.mensalidade_final_centavos).toBe(Math.floor((p.mensalidade_original_centavos * 95 * 2 + 100) / 200));
  });
  it("R20: adicionais de um plano não afetam o outro", () => {
    const r = com({ plano: "essencial", adicionais: { essencial: ["vidros_75"] } });
    expect(plano(r, "principal").adicionais_centavos).toBe(0);
  });
  it("R19: adicional que o plano não oferece é ignorado", () => {
    const r = com({ plano: "essencial", adicionais: { essencial: ["nao_existe"] } });
    expect(plano(r, "essencial").adicionais_marcados).toEqual([]);
  });
  it("R23: adesão combinada vira final; original fica; sem plano escolhido vale a de tabela", () => {
    const comPlano = com({ plano: "principal", adesoes: { principal: 10_000 } });
    expect(plano(comPlano, "principal")).toMatchObject({ adesao_original_centavos: 24_999, adesao_final_centavos: 10_000 });
    expect(plano(comPlano, "essencial").adesao_final_centavos).toBe(24_999);
    expect(ok(comPlano).adesao_final_centavos).toBe(10_000);
    const semPlano = com({ adesoes: { principal: 10_000 } });
    expect(ok(semPlano).adesao_final_centavos).toBe(24_999);
  });
  it("R23: adesão combinada igual a zero é permitida", () => {
    expect(ok(com({ plano: "principal", adesoes: { principal: 0 } })).adesao_final_centavos).toBe(0);
  });
});

describe("fora da tabela (R8–R11)", () => {
  it("R10: caminhão sai sem preço, com motivo sem_faixa e categoria caminhao", () => {
    expect(com({ tipo: "caminhao", marca: "Volvo", modelo: "FH 540" })).toMatchObject({
      status: "fora_da_tabela", categoria: "caminhao", motivo: "sem_faixa", regional: "sudeste",
    });
  });
  it("R11: no teto exato ainda cota; um centavo acima não", () => {
    const naBorda = com({ marca: "Hyundai", valor_fipe_centavos: 15_000_000 });
    expect(naBorda.status).not.toBe("fora_da_tabela");
    const acima = calcularCotacao(catalogo, { ...P01, valor_fipe_centavos: 15_000_001 });
    expect(acima).toMatchObject({ status: "fora_da_tabela", motivo: "acima_do_teto", teto_centavos: 15_000_000 });
  });
  it("R8: marca que não está na lista não tem plano", () => {
    expect(com({ marca: "Marca Inventada", modelo: "X1" })).toMatchObject({ motivo: "nao_coberto", categoria: null });
  });
});

describe("pureza", () => {
  it("não altera a entrada nem o catálogo e é determinística", () => {
    const entrada = { ...P01, plano: "principal", adicionais: { principal: ["vidros_75"] } };
    const copia = JSON.parse(JSON.stringify(entrada));
    const a = calcularCotacao(catalogo, entrada);
    const b = calcularCotacao(catalogo, entrada);
    expect(a).toEqual(b);
    expect(entrada).toEqual(copia);
  });
});
