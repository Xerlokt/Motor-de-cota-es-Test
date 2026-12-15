import { describe, it, expect } from "vitest";
import { CotacaoError, isCotacaoError } from "@/domain/errors";

describe("CotacaoError", () => {
  it("carrega código e mensagem", () => {
    const e = new CotacaoError("uf_obrigatoria", "Escolha o estado de circulação");
    expect(e.code).toBe("uf_obrigatoria");
    expect(e.message).toBe("Escolha o estado de circulação");
    expect(isCotacaoError(e)).toBe(true);
    expect(isCotacaoError(new Error("x"))).toBe(false);
  });
});
