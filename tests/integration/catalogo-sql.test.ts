import { describe, it, expect, beforeAll } from "vitest";
import { bancoDeTeste } from "../helpers/db";
import { catalogo, dados } from "../helpers/dados";
import { seedCatalogo } from "@/infrastructure/sql/seed-catalogo";
import { SqlCatalogRepository } from "@/infrastructure/sql/sql-catalog-repository";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import type { Catalogo } from "@/domain/types";

let carregado: Catalogo;
let sql: Awaited<ReturnType<typeof bancoDeTeste>>["sql"];

beforeAll(async () => {
  ({ sql } = await bancoDeTeste());
  await seedCatalogo(sql, catalogo);
  carregado = await new SqlCatalogRepository(sql).carregar();
}, 120_000);

describe("catálogo no banco (migrations + seed + repositório)", () => {
  it("as tabelas simples voltam iguais ao dados.json", () => {
    expect(carregado.regionais).toEqual(catalogo.regionais);
    expect(carregado.bases).toEqual(catalogo.bases);
    expect(carregado.categorias).toEqual(catalogo.categorias);
    expect(carregado.servicos).toEqual(catalogo.servicos);
    expect(carregado.adicionais).toEqual(catalogo.adicionais);
  });
  it("planos voltam com composição por regional (serviços na ordem, adicionais com preço)", () => {
    expect(carregado.planos).toEqual(catalogo.planos);
  });
  it("tabelas voltam com as 298 faixas, tetos e vínculo com a lista de veículos", () => {
    expect(carregado.tabelas.reduce((n, t) => n + t.faixas.length, 0)).toBe(298);
    expect(carregado.tabelas).toEqual(catalogo.tabelas);
  });
  it("listas de veículos voltam completas", () => {
    expect(Object.keys(carregado.listas_de_veiculos).sort()).toEqual(Object.keys(catalogo.listas_de_veiculos).sort());
    expect(carregado.listas_de_veiculos).toEqual(catalogo.listas_de_veiculos);
  });
  it("seed é idempotente: rodar de novo não duplica nada", async () => {
    await seedCatalogo(sql, catalogo);
    const de = await new SqlCatalogRepository(sql).carregar();
    expect(de.tabelas.reduce((n, t) => n + t.faixas.length, 0)).toBe(298);
    expect(de.planos).toEqual(catalogo.planos);
  }, 120_000);

  it("os 10 casos de conferência batem ao centavo lendo do banco", () => {
    for (const caso of dados.casos_de_conferencia.casos) {
      const r = calcularCotacao(carregado, caso.entrada as unknown as CotacaoEntrada);
      const { planos: esperados, ...resto } = caso.esperado;
      expect(r, caso.id).toMatchObject(resto);
      if (r.status === "ok") {
        r.planos.forEach((p, i) => {
          const { qtd_servicos, ...numeros } = esperados[i];
          expect(p, caso.id).toMatchObject(numeros);
          expect(p.servicos, caso.id).toHaveLength(qtd_servicos);
        });
      }
    }
  });
});
