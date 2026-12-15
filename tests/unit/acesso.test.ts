import { describe, it, expect } from "vitest";
import { exigirAdmin, exigirLogin, podeConfigurar } from "@/application/acesso";
import { AcessoNegadoError, NaoAutenticadoError } from "@/application/errors";
import type { Ator } from "@/domain/acesso";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };
const vendedor: Ator = { id: "v", nome: "Vera", papel: "vendedor", ativo: true };

describe("acesso (Configuração é só do administrador)", () => {
  it("admin ativo pode configurar", () => {
    expect(podeConfigurar(admin)).toBe(true);
    expect(() => exigirAdmin(admin)).not.toThrow();
  });
  it("vendedor não configura", () => {
    expect(podeConfigurar(vendedor)).toBe(false);
    expect(() => exigirAdmin(vendedor)).toThrow(AcessoNegadoError);
  });
  it("admin desativado não configura", () => {
    expect(() => exigirAdmin({ ...admin, ativo: false })).toThrow(AcessoNegadoError);
  });
  it("sem login ninguém entra", () => {
    expect(() => exigirAdmin(null)).toThrow(NaoAutenticadoError);
    expect(() => exigirLogin(null)).toThrow(NaoAutenticadoError);
    expect(() => exigirLogin(undefined)).toThrow(NaoAutenticadoError);
  });
  it("vendedor ativo passa no login; desativado não", () => {
    expect(exigirLogin(vendedor)).toBe(vendedor);
    expect(() => exigirLogin({ ...vendedor, ativo: false })).toThrow(AcessoNegadoError);
  });
});
