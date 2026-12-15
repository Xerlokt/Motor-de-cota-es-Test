import { describe, it, expect } from "vitest";
import { resolveRegional } from "@/domain/services/regional-resolver";
import { CotacaoError } from "@/domain/errors";
import type { Base, Regional } from "@/domain/types";

const regionais: Regional[] = [
  { id: "sul", nome: "Sul", ufs: ["PR", "RS", "SC"] },
  { id: "sudeste", nome: "Sudeste", ufs: ["SP", "RJ"] },
];
const bases: Base[] = [
  { id: "multi", nome: "Multi", regionais: ["sul", "sudeste"] },
  { id: "so-sul", nome: "Só Sul", regionais: ["sul"] },
];
const codeOf = (fn: () => unknown) => {
  try { fn(); } catch (e) { return (e as CotacaoError).code; }
  return null;
};

describe("resolveRegional (R1–R3)", () => {
  it("R1: regional sai da UF, case-insensitive", () => {
    expect(resolveRegional(regionais, bases, "multi", "SP")).toBe("sudeste");
    expect(resolveRegional(regionais, bases, "multi", "sp")).toBe("sudeste");
    expect(resolveRegional(regionais, bases, "multi", " pr ")).toBe("sul");
  });

  it("R1: UF fora de qualquer regional → uf_sem_regional", () => {
    expect(codeOf(() => resolveRegional(regionais, bases, "multi", "XX"))).toBe("uf_sem_regional");
  });

  it("R2: sem UF e base com uma regional só → vale ela", () => {
    expect(resolveRegional(regionais, bases, "so-sul", undefined)).toBe("sul");
    expect(resolveRegional(regionais, bases, "so-sul", "")).toBe("sul");
  });

  it("R2: sem UF e base com várias regionais → uf_obrigatoria", () => {
    expect(codeOf(() => resolveRegional(regionais, bases, "multi", undefined))).toBe("uf_obrigatoria");
  });

  it("R3: base sem a regional habilitada → regional_fora_da_base", () => {
    expect(codeOf(() => resolveRegional(regionais, bases, "so-sul", "SP"))).toBe("regional_fora_da_base");
  });

  it("R3: base inexistente → base_inexistente", () => {
    expect(codeOf(() => resolveRegional(regionais, bases, "nada", "SP"))).toBe("base_inexistente");
  });
});
