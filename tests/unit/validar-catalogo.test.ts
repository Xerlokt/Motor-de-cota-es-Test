import { describe, it, expect } from "vitest";
import { validarCatalogo } from "@/domain/config/validar-catalogo";
import type { Catalogo } from "@/domain/types";
import { catalogo } from "../helpers/dados";

const clone = () => structuredClone(catalogo) as Catalogo;
const campos = (c: Catalogo) => validarCatalogo(c).map((p) => p.campo);

describe("validarCatalogo", () => {
  it("o dados.json oficial é válido", () => {
    expect(validarCatalogo(catalogo)).toEqual([]);
  });

  it("R1: uma UF não pode estar em duas regionais", () => {
    const c = clone(); c.regionais[0]!.ufs.push("SP");
    expect(validarCatalogo(c).some((p) => p.mensagem.includes("SP"))).toBe(true);
  });
  it("UF precisa ter 2 letras maiúsculas", () => {
    const c = clone(); c.regionais[0]!.ufs.push("xx");
    expect(campos(c)).toContain("regionais.sul.ufs");
  });
  it("id duplicado e id fora do padrão", () => {
    const c = clone(); c.servicos.push({ ...c.servicos[0]! });
    expect(validarCatalogo(c).some((p) => /duplicado/i.test(p.mensagem))).toBe(true);
    const d = clone(); d.regionais.push({ id: "Com Espaço", nome: "x", ufs: [] });
    expect(validarCatalogo(d).some((p) => p.campo.startsWith("regionais."))).toBe(true);
  });
  it("base precisa de ao menos uma regional que exista", () => {
    const c = clone(); c.bases[0]!.regionais = [];
    expect(campos(c)).toContain("bases.ligados-007.regionais");
    const d = clone(); d.bases[0]!.regionais = ["marte"];
    expect(campos(d)).toContain("bases.ligados-007.regionais");
  });
  it("adicional: preço inteiro ≥ 0 e conflito com adicional existente, que não seja ele mesmo", () => {
    const c = clone(); c.adicionais[0]!.preco_centavos = -1;
    expect(campos(c)).toContain(`adicionais.${c.adicionais[0]!.id}.preco_centavos`);
    const d = clone(); d.adicionais[0]!.conflita_com = ["nao_existe"];
    expect(campos(d)).toContain(`adicionais.${d.adicionais[0]!.id}.conflita_com`);
    const e = clone(); e.adicionais[0]!.conflita_com = [e.adicionais[0]!.id];
    expect(campos(e)).toContain(`adicionais.${e.adicionais[0]!.id}.conflita_com`);
  });
  it("plano: serviço, adicional e regional da composição precisam existir", () => {
    const c = clone(); c.planos[0]!.composicao.sul!.servicos.push({ servico: "fantasma" });
    expect(campos(c)).toContain("planos.essencial.composicao.sul.servicos");
    const d = clone(); d.planos[0]!.composicao.sul!.adicionais.push({ adicional: "fantasma", preco_centavos: 1 });
    expect(campos(d)).toContain("planos.essencial.composicao.sul.adicionais");
    const e = clone(); e.planos[0]!.regionais.push("marte");
    expect(campos(e)).toContain("planos.essencial.regionais");
  });
  it("tabela: vigência, regional, lista e adesão", () => {
    const c = clone(); c.tabelas[0]!.vigente_ate = "2000-01-01";
    expect(campos(c)).toContain(`tabelas.${c.tabelas[0]!.id}.vigente_ate`);
    const d = clone(); d.tabelas[0]!.regional = "marte";
    expect(campos(d)).toContain(`tabelas.${d.tabelas[0]!.id}.regional`);
    const e = clone(); e.tabelas[0]!.lista_de_veiculos = "nao-existe";
    expect(campos(e)).toContain(`tabelas.${e.tabelas[0]!.id}.lista_de_veiculos`);
    const f = clone(); f.tabelas[0]!.adesao_padrao_centavos = -5;
    expect(campos(f)).toContain(`tabelas.${f.tabelas[0]!.id}.adesao_padrao_centavos`);
  });
  it("faixa: sobreposta na mesma categoria, invertida, plano inexistente, preço negativo, participação inválida", () => {
    const base = () => { const c = clone(); const t = c.tabelas[0]!; return { c, t, f: t.faixas.filter((x) => x.categoria === "carro") }; };
    const a = base(); a.f[1]!.fipe_de_centavos = a.f[0]!.fipe_ate_centavos; // encosta (sobrepõe 1 centavo)
    expect(validarCatalogo(a.c).some((p) => /sobrep/i.test(p.mensagem))).toBe(true);
    const b = base(); b.f[0]!.fipe_ate_centavos = -1;
    expect(validarCatalogo(b.c).some((p) => /faixa/i.test(p.campo))).toBe(true);
    const c2 = base(); c2.f[0]!.mensalidades["fantasma"] = 100;
    expect(validarCatalogo(c2.c).some((p) => p.mensagem.includes("fantasma"))).toBe(true);
    const d = base(); d.f[0]!.mensalidades["essencial"] = -1;
    expect(validarCatalogo(d.c).length).toBeGreaterThan(0);
    const e = base(); e.f[0]!.participacao = { tipo: "percentual", bps: 20_000 };
    expect(validarCatalogo(e.c).length).toBeGreaterThan(0);
  });
  it("faixas de categorias diferentes podem ter os mesmos valores", () => {
    expect(validarCatalogo(catalogo)).toEqual([]);
  });
});
