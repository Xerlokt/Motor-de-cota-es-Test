import { describe, it, expect } from "vitest";
import { selectPlanos, servicosComoTexto } from "@/domain/services/planos";
import type { Faixa, Plano, Servico } from "@/domain/types";

const plano = (id: string, ordem: number, regionais: string[]): Plano => ({
  id, nome: id, descricao: "", tipo_veiculo: "carro", ordem, regionais, composicao: {},
});
const faixa = (mensalidades: Record<string, number>): Faixa => ({
  categoria: "carro", fipe_de_centavos: 0, fipe_ate_centavos: 1, adesao_centavos: null,
  participacao: { tipo: "fixa", centavos: 1 }, cobra_rastreador: false, mensalidades,
});
const planos = [plano("principal", 20, ["sul", "sudeste"]), plano("essencial", 10, ["sul", "sudeste"]), plano("moto", 30, ["sul"])];
const codeOf = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as { code: string }).code; } return null; };

describe("selectPlanos (R12, R13)", () => {
  it("só planos com mensalidade na faixa, na ordem de `ordem`", () => {
    const r = selectPlanos(planos, faixa({ principal: 200, essencial: 100 }), "sul");
    expect(r.map((p) => p.id)).toEqual(["essencial", "principal"]);
  });
  it("exclui plano que não atende a regional", () => {
    const r = selectPlanos(planos, faixa({ principal: 200, moto: 50 }), "sudeste");
    expect(r.map((p) => p.id)).toEqual(["principal"]);
  });
  it("R13: faixa sem nenhum plano → sem_plano_na_faixa", () => {
    expect(codeOf(() => selectPlanos(planos, faixa({}), "sul"))).toBe("sem_plano_na_faixa");
  });
  it("R13: plano escolhido fora dos que apareceram → plano_indisponivel", () => {
    expect(codeOf(() => selectPlanos(planos, faixa({ principal: 200 }), "sul", "essencial"))).toBe("plano_indisponivel");
  });
  it("R13: plano escolhido que apareceu é aceito", () => {
    expect(selectPlanos(planos, faixa({ principal: 200 }), "sul", "principal")).toHaveLength(1);
  });
});

describe("servicosComoTexto (R18)", () => {
  const servicos: Servico[] = [
    { id: "colisao", nome: "Colisão" },
    { id: "guincho", nome: "Guincho/Reboque (até 24 utilizações)" },
  ];
  it("mantém a ordem e junta o detalhe quando existe", () => {
    const itens = [{ servico: "guincho", detalhe: "500km de ida e 500km de volta" }, { servico: "colisao" }];
    expect(servicosComoTexto(itens, servicos)).toEqual([
      "Guincho/Reboque (até 24 utilizações) — 500km de ida e 500km de volta",
      "Colisão",
    ]);
  });
});
