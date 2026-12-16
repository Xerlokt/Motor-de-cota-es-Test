import { describe, it, expect } from "vitest";
import { montarEndereco } from "@/presentation/endereco";

describe("montarEndereco", () => {
  it("variável fixa vence, sem barra final", () => {
    expect(montarEndereco({ fixo: "https://app.exemplo.com/", host: "evil.com" })).toBe("https://app.exemplo.com");
  });
  it("sem variável: usa host e proto do pedido; localhost é http", () => {
    expect(montarEndereco({ host: "app.vercel.app", proto: "https" })).toBe("https://app.vercel.app");
    expect(montarEndereco({ host: "localhost:3000" })).toBe("http://localhost:3000");
  });
  it("host malicioso ou proto estranho é descartado", () => {
    for (const host of ["evil.com/x", "a.com@evil.com", "a.com\r\nX: y", "javascript:alert(1)//", "a b.com", ""]) {
      expect(montarEndereco({ host, proto: "https" })).toBe("http://localhost:3000");
    }
    expect(montarEndereco({ host: "app.com", proto: "javascript" })).toBe("https://app.com");
  });
});
