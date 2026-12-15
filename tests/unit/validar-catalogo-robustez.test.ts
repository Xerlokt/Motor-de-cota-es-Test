import { describe, it, expect } from "vitest";
import { validarCatalogo } from "@/domain/config/validar-catalogo";
import type { Catalogo } from "@/domain/types";
import { catalogo } from "../helpers/dados";

const clone = () => structuredClone(catalogo) as Catalogo;
const tem = (c: Catalogo, trecho: RegExp) => validarCatalogo(c).some((p) => trecho.test(p.campo + " " + p.mensagem));

describe("validarCatalogo: o que deixaria a cotação quebrar ou errar", () => {
  it("plano que atende uma regional precisa ter composição nela", () => {
    const c = clone(); delete c.planos[0]!.composicao["sul"];
    expect(tem(c, /planos\.essencial.*composi/i)).toBe(true);
  });
  it("plano sem nenhuma regional", () => {
    const c = clone(); c.planos[0]!.regionais = [];
    expect(tem(c, /planos\.essencial\.regionais/)).toBe(true);
  });
  it("ordem de plano duplicada (a ordem decide como os planos aparecem)", () => {
    const c = clone(); c.planos[1]!.ordem = c.planos[0]!.ordem;
    expect(tem(c, /ordem/i)).toBe(true);
  });
  it("mensalidade de plano de moto numa faixa de carro (tipo do plano x categoria da faixa)", () => {
    const c = clone(); const f = c.tabelas[0]!.faixas.find((x) => x.categoria === "carro")!; f.mensalidades["motocicleta"] = 100;
    expect(tem(c, /tipo|motocicleta/i)).toBe(true);
  });
  it("mensalidade de plano que não atende a regional da tabela", () => {
    const c = clone(); c.planos[0]!.regionais = c.planos[0]!.regionais.filter((r) => r !== "sul"); delete c.planos[0]!.composicao["sul"];
    expect(tem(c, /não atende|nao atende/i)).toBe(true);
  });
  it("tabela sem faixas", () => {
    const c = clone(); c.tabelas[0]!.faixas = [];
    expect(tem(c, /tabelas\.sul-2026-09-30\.faixas/)).toBe(true);
  });
  it("data inexistente no calendário", () => {
    const c = clone(); c.tabelas[0]!.vigente_de = "2026-13-45";
    expect(tem(c, /vigente_de/)).toBe(true);
    const d = clone(); d.tabelas[0]!.vigente_ate = "2026-02-30";
    expect(tem(d, /vigente_ate/)).toBe(true);
  });
  it("sigla de estado que não existe no Brasil", () => {
    const c = clone(); c.regionais[0]!.ufs.push("ZZ");
    expect(tem(c, /ZZ/)).toBe(true);
  });
  it("adicional repetido na composição", () => {
    const c = clone(); const comp = c.planos[0]!.composicao["sul"]!; comp.adicionais.push({ ...comp.adicionais[0]! });
    expect(tem(c, /repetid/i)).toBe(true);
  });
  it("texto com caractere nulo (o Postgres recusaria) e texto gigante", () => {
    const c = clone(); c.servicos[0]!.nome = "Colisão\u0000";
    expect(tem(c, /servicos\.[^ ]*\.nome/)).toBe(true);
    const d = clone(); d.servicos[0]!.nome = "x".repeat(5_000_000);
    expect(tem(d, /servicos\.[^ ]*\.nome/)).toBe(true);
  });
  it("listas gigantes são recusadas (limite de tamanho)", () => {
    const c = clone(); c.regionais[0]!.ufs = Array.from({ length: 100 }, () => "SP");
    expect(validarCatalogo(c).length).toBeGreaterThan(0);
    const d = clone(); const f = d.tabelas[0]!.faixas[0]!; d.tabelas[0]!.faixas = Array.from({ length: 5_000 }, () => ({ ...f }));
    expect(tem(d, /faixas/)).toBe(true);
  });
  it("chave __proto__ em composicao ou mensalidades é recusada", () => {
    const c = clone(); Object.defineProperty(c.planos[0]!.composicao, "__proto__", { value: { servicos: [], adicionais: [] }, enumerable: true });
    expect(validarCatalogo(c).length).toBeGreaterThan(0);
    const d = clone(); Object.defineProperty(d.tabelas[0]!.faixas[0]!.mensalidades, "__proto__", { value: 1, enumerable: true });
    expect(validarCatalogo(d).length).toBeGreaterThan(0);
  });
  it("estrutura quebrada nunca lança: vira problema de validação", () => {
    const c = clone(); delete (c.regionais[0] as unknown as Record<string, unknown>).ufs;
    expect(() => validarCatalogo(c)).not.toThrow();
    expect(validarCatalogo(c).length).toBeGreaterThan(0);
    const d = clone(); (d.planos[0] as unknown as Record<string, unknown>).composicao = null;
    expect(() => validarCatalogo(d)).not.toThrow();
    expect(validarCatalogo(d).length).toBeGreaterThan(0);
  });
  it("o dados.json oficial continua válido com as regras novas", () => {
    expect(validarCatalogo(catalogo)).toEqual([]);
  });
});
