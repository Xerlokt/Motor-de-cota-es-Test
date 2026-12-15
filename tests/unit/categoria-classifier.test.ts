import { describe, it, expect } from "vitest";
import { classifyVeiculo } from "@/domain/services/categoria-classifier";
import type { Categoria, ListaDeVeiculos } from "@/domain/types";

const categorias: Categoria[] = [
  { id: "carro", nome: "Carro", tipo_veiculo: "carro", desempate: 4 },
  { id: "importado", nome: "Importado", tipo_veiculo: "carro", desempate: 3 },
  { id: "caminhonete_especial", nome: "Caminhonete", tipo_veiculo: "carro", desempate: 1 },
  { id: "van", nome: "Van", tipo_veiculo: "carro", desempate: 2 },
  { id: "caminhao", nome: "Caminhão", tipo_veiculo: "caminhao", desempate: 1 },
  { id: "moto", nome: "Motocicleta", tipo_veiculo: "moto", desempate: 1 },
];

const lista: ListaDeVeiculos = {
  carro: [
    { marca: "VW - VolksWagen", ano_minimo: null, familias: ["GOL", "POLO"], versoes: ["GOL CITY 1.0"] },
    { marca: "Fiat", ano_minimo: 2010, familias: ["UNO"], versoes: [] },
  ],
  caminhonete_especial: [
    { marca: "VW - VolksWagen", ano_minimo: null, familias: ["T-CROSS", "GOL"], versoes: [] },
  ],
  importado: [
    { marca: "VW - VolksWagen", ano_minimo: null, familias: ["GOL"], versoes: ["GOL EXCLUSIVO"] },
  ],
  moto: [{ marca: "HONDA", ano_minimo: null, familias: ["CB"], versoes: ["CB 500F"] }],
  van: [], 
};

const run = (tipo: "carro" | "moto" | "caminhao", marca: string, modelo: string, ano?: number) =>
  classifyVeiculo({ categorias, lista, tipo, marca, modelo, anoModelo: ano });

describe("classifyVeiculo (R5, R8, R9)", () => {
  it("R5: caminhão vai direto pra categoria caminhao, sem consultar lista", () => {
    expect(run("caminhao", "Qualquer", "Coisa")).toEqual({ status: "ok", categoriaId: "caminhao" });
  });

  it("R5: moto só procura em categorias de moto", () => {
    expect(run("moto", "Honda", "CB 500F")).toEqual({ status: "ok", categoriaId: "moto" });
  });

  it("R8.2: família — o modelo começa pela família", () => {
    expect(run("carro", "Fiat", "Uno Mille Way 1.0", 2012)).toEqual({ status: "ok", categoriaId: "carro" });
  });

  it("R8.2: marca é comparada normalizada", () => {
    expect(run("carro", "vw-volkswagen", "Polo Highline 1.0")).toEqual({ status: "ok", categoriaId: "carro" });
  });

  it("R8.1: versão igual ao modelo vence qualquer família", () => {
    // 'GOL EXCLUSIVO' é versão em importado; 'GOL' é família em carro e caminhonete
    expect(run("carro", "VW - VolksWagen", "Gol Exclusivo")).toEqual({ status: "ok", categoriaId: "importado" });
  });

  it("R8.2: se mais de uma família serve, vence a mais longa", () => {
    // 'GOL CITY 1.0' é versão em carro; outro caso: família mais longa
    const l: ListaDeVeiculos = {
      carro: [{ marca: "X", ano_minimo: null, familias: ["GOL"], versoes: [] }],
      van: [{ marca: "X", ano_minimo: null, familias: ["GOLF"], versoes: [] }],
    };
    expect(classifyVeiculo({ categorias, lista: l, tipo: "carro", marca: "X", modelo: "Golf GTI" }))
      .toEqual({ status: "ok", categoriaId: "van" });
  });

  it("R8.3: empate de família entre categorias → menor desempate", () => {
    // 'GOL' é família de carro (4) e caminhonete_especial (1) → caminhonete
    expect(run("carro", "VW - VolksWagen", "Gol Rallye")).toEqual({ status: "ok", categoriaId: "caminhonete_especial" });
  });

  it("R8: não achou → nao_coberto", () => {
    expect(run("carro", "BYD", "Dolphin")).toEqual({ status: "fora", motivo: "nao_coberto" });
    expect(run("carro", "Fiat", "Palio")).toEqual({ status: "fora", motivo: "nao_coberto" });
  });

  it("R9: ano abaixo do mínimo → ano_nao_coberto com o ano de cobertura", () => {
    expect(run("carro", "Fiat", "Uno Mille", 2005)).toEqual({
      status: "fora", motivo: "ano_nao_coberto", categoriaId: "carro", cobreDesde: 2010,
    });
  });

  it("R9: no ano mínimo cobre; sem ano informado não confere", () => {
    expect(run("carro", "Fiat", "Uno Mille", 2010).status).toBe("ok");
    expect(run("carro", "Fiat", "Uno Mille", undefined).status).toBe("ok");
  });
});
