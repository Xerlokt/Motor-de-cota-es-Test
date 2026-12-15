import { describe, it, expect } from "vitest";
import { lerAdicional, lerBase, lerJson, lerRegional, lerServico } from "@/presentation/formularios";

const form = (campos: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  return fd;
};

describe("lerRegional", () => {
  it("nova: gera o id pelo nome; estados em maiúsculas, separados por vírgula, espaço ou linha", () => {
    expect(lerRegional(form({ nome: "Centro-Oeste", ufs: "df, go\nms  mt" }))).toEqual({ id: "centro_oeste", nome: "Centro-Oeste", ufs: ["DF", "GO", "MS", "MT"] });
  });
  it("edição: o id vem do formulário e não muda com o nome", () => {
    expect(lerRegional(form({ id: "sul", nome: "Sul do Brasil", ufs: "PR RS SC" })).id).toBe("sul");
  });
  it("sem estados é permitido", () => {
    expect(lerRegional(form({ nome: "Exterior", ufs: "" })).ufs).toEqual([]);
  });
});

describe("lerBase", () => {
  it("regionais marcadas", () => {
    expect(lerBase(form({ nome: "Ligados 007", publico: "externo", regionais: ["sul", "norte"] }))).toEqual({
      id: "ligados_007", nome: "Ligados 007", publico: "externo", regionais: ["sul", "norte"],
    });
  });
  it("sem público não grava a chave", () => {
    expect(lerBase(form({ nome: "X", publico: "", regionais: ["sul"] }))).not.toHaveProperty("publico");
  });
});

describe("lerServico", () => {
  it("tipo e descrição opcionais", () => {
    expect(lerServico(form({ nome: "Colisão", tipo: "", descricao: "" }))).toEqual({ id: "colisao", nome: "Colisão" });
    expect(lerServico(form({ nome: "Guincho", tipo: "assistencia", descricao: "24h" }))).toMatchObject({ tipo: "assistencia", descricao: "24h" });
  });
});

describe("lerAdicional", () => {
  it("preço em reais vira centavos; conflitos marcados", () => {
    expect(lerAdicional(form({ nome: "Vidros em geral: 75%", preco: "60,00", conflita_com: ["terceiros_mais_20_mil"] }))).toEqual({
      id: "vidros_em_geral_75", nome: "Vidros em geral: 75%", preco_centavos: 6_000, conflita_com: ["terceiros_mais_20_mil"],
    });
  });
  it("preço inválido não vira zero escondido: vira NaN para a validação recusar", () => {
    expect(Number.isNaN(lerAdicional(form({ nome: "X", preco: "abc" })).preco_centavos)).toBe(true);
  });
});

describe("lerJson", () => {
  it("lê objeto; lixo vira undefined", () => {
    expect(lerJson(form({ dados: "{\"a\":1}" }), "dados")).toEqual({ a: 1 });
    expect(lerJson(form({ dados: "{quebrado" }), "dados")).toBeUndefined();
    expect(lerJson(form({}), "dados")).toBeUndefined();
  });
  it("texto gigante é recusado", () => {
    expect(lerJson(form({ dados: JSON.stringify({ x: "a".repeat(3_000_000) }) }), "dados")).toBeUndefined();
  });
});
