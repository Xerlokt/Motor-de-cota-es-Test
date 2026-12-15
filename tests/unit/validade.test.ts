import { describe, it, expect } from "vitest";
import { validaAte } from "@/domain/services/validade";

describe("validaAte (R25): data da cotação + 7 dias", () => {
  it("soma 7 dias", () => expect(validaAte("2026-12-14")).toBe("2026-12-21"));
  it("vira o mês", () => expect(validaAte("2026-09-25")).toBe("2026-10-02"));
  it("vira o ano", () => expect(validaAte("2026-12-28")).toBe("2027-01-04"));
  it("ano bissexto", () => expect(validaAte("2028-02-25")).toBe("2028-03-03"));
});
