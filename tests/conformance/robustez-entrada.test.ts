import { describe, it, expect } from "vitest";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import { formatBRL } from "@/domain/money";
import { catalogo } from "../helpers/dados";

const base: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900,
};
// Entradas vindas de JSON podem trazer null no lugar de "ausente".
const run = (extra: Record<string, unknown>) => calcularCotacao(catalogo, { ...base, ...extra } as CotacaoEntrada);

describe("campos opcionais com null contam como ausentes", () => {
  it("B1: ano_modelo null não vira ano_nao_coberto (Ford tem ano mínimo)", () => {
    const ford = { marca: "Ford", modelo: "Ka 1.0" };
    expect(run({ ...ford, ano_modelo: null }).status).not.toBe("erro");
    expect(run({ ...ford, ano_modelo: null })).toEqual(run({ ...ford, ano_modelo: undefined }));
  });
  it("B2: cupom_pct null = sem cupom", () => {
    const r = run({ cupom_pct: null, plano: "principal" });
    expect(r.status).toBe("ok");
    expect(r).toEqual(run({ plano: "principal" }));
  });
  it("plano, uf, adicionais e adesoes null também são ignorados", () => {
    const r = run({ plano: null, adicionais: null, adesoes: null, cupom_pct: null });
    expect(r.status).toBe("ok");
  });
});

describe("data", () => {
  it("S2: data que não existe no calendário → entrada_invalida", () => {
    for (const data of ["2026-13-45", "2026-02-30", "2026-00-10", "2025-02-29"]) {
      expect(run({ data })).toMatchObject({ status: "erro", code: "entrada_invalida" });
    }
  });
  it("29/02 de ano bissexto é válida", () => {
    expect(run({ data: "2028-02-29" }).status).toBe("ok");
  });
});

describe("S1: vigente_ate vazio = sem fim, seja null, undefined ou texto vazio", () => {
  for (const vazio of [null, undefined, ""]) {
    it(`vigente_ate = ${JSON.stringify(vazio)}`, () => {
      const cat = structuredClone(catalogo);
      cat.tabelas.forEach((t) => { (t as { vigente_ate: unknown }).vigente_ate = t.vigente_ate === null ? vazio : t.vigente_ate; });
      expect(calcularCotacao(cat, base).status).toBe("ok");
    });
  }
});

describe("S6: fora da tabela traz a mensagem para o vendedor", () => {
  it("nao_coberto usa o texto do playbook (R8)", () => {
    expect(run({ marca: "BYD", modelo: "Dolphin Mini GS (Elétrico)" })).toMatchObject({
      motivo: "nao_coberto", mensagem: "Sem plano disponível para esse veículo",
    });
  });
  it("acima_do_teto informa o teto", () => {
    const r = run({ valor_fipe_centavos: 16_736_800 });
    expect(r).toMatchObject({ motivo: "acima_do_teto" });
    expect((r as { mensagem: string }).mensagem).toContain("R$ 150.000,00");
  });
  it("ano_nao_coberto informa o ano de cobertura", () => {
    const r = run({ marca: "Ford", modelo: "Ka 1.0", ano_modelo: 1980 });
    expect(r).toMatchObject({ motivo: "ano_nao_coberto", cobre_desde: 1993 });
    expect((r as { mensagem: string }).mensagem).toContain("1993");
  });
  it("sem_faixa (caminhão) explica", () => {
    expect((run({ tipo: "caminhao", marca: "Volvo", modelo: "FH" }) as { mensagem: string }).mensagem).toMatch(/categoria/i);
  });
});

describe("formatBRL", () => {
  it("formata centavos em reais", () => {
    expect(formatBRL(15_000_000)).toBe("R$ 150.000,00");
    expect(formatBRL(24_999)).toBe("R$ 249,99");
    expect(formatBRL(5)).toBe("R$ 0,05");
  });
});
