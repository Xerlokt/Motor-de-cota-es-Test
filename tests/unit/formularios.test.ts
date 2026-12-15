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

import { lerAjustes, lerNovaNegociacao } from "@/presentation/formularios";

describe("lerAjustes (cotador)", () => {
  const sp = (s: string) => new URLSearchParams(s);
  it("lê base, plano, cupom, adicionais por plano e adesão combinada em reais", () => {
    const a = lerAjustes(sp("base=b1&plano=principal&cupom=10&ad__principal=vidros&ad__principal=carro_reserva&ad__essencial=x&adesao__principal=150,00&adesao__essencial="));
    expect(a).toEqual({
      base: "b1", plano: "principal", cupom_pct: 10,
      adicionais: { principal: ["vidros", "carro_reserva"], essencial: ["x"] }, adesoes: { principal: 15_000 },
    });
  });
  it("campos vazios saem do objeto; adesão ilegível vira NaN para o motor recusar", () => {
    expect(lerAjustes(sp("base=b1&plano=&cupom="))).toEqual({ base: "b1" });
    expect(Number.isNaN(lerAjustes(sp("base=b1&adesao__principal=abc")).adesoes!.principal)).toBe(true);
  });
  it("cupom que não é número vira NaN (o motor devolve entrada inválida)", () => {
    expect(Number.isNaN(lerAjustes(sp("base=b1&cupom=abc")).cupom_pct)).toBe(true);
  });
  it("funciona com FormData também", () => {
    const fd = new FormData(); fd.append("base", "b1"); fd.append("ad__p", "x");
    expect(lerAjustes(fd)).toEqual({ base: "b1", adicionais: { p: ["x"] } });
  });
});

describe("lerNovaNegociacao", () => {
  it("monta cliente e veículo; FIPE em reais vira centavos", () => {
    const n = lerNovaNegociacao(form({ nome: " Maria ", celular: "(11) 99999-0000", email: "", placa: "abc1d23", tipo: "carro", marca: "Hyundai", modelo: "Creta", ano_modelo: "2018", valor_fipe: "77.829,00", uf: "sp" }));
    expect(n).toEqual({
      cliente: { nome: "Maria", celular: "(11) 99999-0000" },
      veiculo: { placa: "abc1d23", tipo: "carro", marca: "Hyundai", modelo: "Creta", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "sp" },
    });
  });
  it("número ilegível vira NaN: a validação do domínio recusa com mensagem do campo", () => {
    const n = lerNovaNegociacao(form({ nome: "M", celular: "1", tipo: "carro", marca: "a", modelo: "b", ano_modelo: "x", valor_fipe: "abc", uf: "SP" }));
    expect(Number.isNaN(n.veiculo.ano_modelo)).toBe(true);
    expect(Number.isNaN(n.veiculo.valor_fipe_centavos)).toBe(true);
  });
});
