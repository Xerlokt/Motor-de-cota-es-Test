import { describe, it, expect } from "vitest";
import { selectTabelaVigente } from "@/domain/services/tabela-vigente";
import type { Tabela } from "@/domain/types";

const t = (id: string, regional: string, de: string, ate: string | null): Tabela => ({
  id, regional, nome: id, vigente_de: de, vigente_ate: ate, adesao_padrao_centavos: 24999,
  lista_de_veiculos: id, teto_centavos: {}, faixas: [],
});
const tabelas = [
  t("sudeste-antiga", "sudeste", "2026-09-18", "2026-09-29"),
  t("sudeste-atual", "sudeste", "2026-09-30", null),
  t("sul", "sul", "2026-09-30", null),
];
const codeOf = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as { code: string }).code; } return null; };

describe("selectTabelaVigente (R4)", () => {
  it("escolhe a tabela da regional vigente na data", () => {
    expect(selectTabelaVigente(tabelas, "sudeste", "2026-12-14").id).toBe("sudeste-atual");
    expect(selectTabelaVigente(tabelas, "sudeste", "2026-09-25").id).toBe("sudeste-antiga");
  });
  it("as duas pontas da vigência valem", () => {
    expect(selectTabelaVigente(tabelas, "sudeste", "2026-09-18").id).toBe("sudeste-antiga");
    expect(selectTabelaVigente(tabelas, "sudeste", "2026-09-29").id).toBe("sudeste-antiga");
    expect(selectTabelaVigente(tabelas, "sudeste", "2026-09-30").id).toBe("sudeste-atual");
  });
  it("vigente_ate vazio = sem fim", () => {
    expect(selectTabelaVigente(tabelas, "sul", "2099-01-01").id).toBe("sul");
  });
  it("mais de uma serve → vence a de vigente_de mais recente", () => {
    const sobrepostas = [t("velha", "sul", "2026-01-01", null), t("nova", "sul", "2026-06-01", null)];
    expect(selectTabelaVigente(sobrepostas, "sul", "2026-12-14").id).toBe("nova");
  });
  it("nenhuma serve → sem_tabela_vigente", () => {
    expect(codeOf(() => selectTabelaVigente(tabelas, "sudeste", "2026-09-10"))).toBe("sem_tabela_vigente");
    expect(codeOf(() => selectTabelaVigente(tabelas, "norte", "2026-12-14"))).toBe("sem_tabela_vigente");
  });
});
