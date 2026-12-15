import { describe, it, expect } from "vitest";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import { catalogo, dados } from "../helpers/dados";

const casos = dados.casos_de_conferencia.casos;

describe("casos de conferência do dados.json (ao centavo)", () => {
  it("há 10 casos", () => expect(casos).toHaveLength(10));

  for (const caso of casos) {
    it(`${caso.id} — ${caso.titulo}`, () => {
      const r = calcularCotacao(catalogo, caso.entrada as unknown as CotacaoEntrada);
      const { planos: planosEsperados, ...resto } = caso.esperado;
      expect(r).toMatchObject(resto);
      if (caso.esperado.status === "ok") {
        if (r.status !== "ok") throw new Error("esperava ok");
        expect(r.planos).toHaveLength(planosEsperados.length);
        planosEsperados.forEach((pe: Record<string, unknown>, i: number) => {
          const { qtd_servicos, ...numeros } = pe;
          expect(r.planos[i]).toMatchObject(numeros);
          expect(r.planos[i]!.servicos).toHaveLength(qtd_servicos as number);
        });
      }
    });
  }
});
