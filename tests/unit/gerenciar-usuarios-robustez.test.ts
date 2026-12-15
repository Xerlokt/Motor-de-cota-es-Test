import { describe, it, expect, beforeEach } from "vitest";
import { GerenciarUsuarios } from "@/application/use-cases/gerenciar-usuarios";
import { ResolverAtor } from "@/application/use-cases/resolver-ator";
import { ConfigInvalidaError } from "@/application/errors";
import { InMemoryPerfilRepository } from "@/infrastructure/memory/in-memory-perfil-repository";
import type { AuthAdmin } from "@/application/ports/auth-admin";
import type { Ator } from "@/domain/acesso";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const atorA: Ator = { id: A, nome: "Ana", papel: "admin", ativo: true };
const atorB: Ator = { id: B, nome: "Beto", papel: "admin", ativo: true };

class Auth implements AuthAdmin {
  falharRemocao = false;
  async criarUsuario() { return { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" }; }
  async removerUsuario() { if (this.falharRemocao) throw new Error("falha ao remover login"); }
}
let perfis: InMemoryPerfilRepository; let auth: Auth; let uc: GerenciarUsuarios;
beforeEach(() => {
  perfis = new InMemoryPerfilRepository([
    { id: A, nome: "Ana", email: "a@x.com", papel: "admin", ativo: true },
    { id: B, nome: "Beto", email: "b@x.com", papel: "admin", ativo: true },
  ]);
  auth = new Auth(); uc = new GerenciarUsuarios(perfis, auth);
});
const admins = async () => (await perfis.listar()).filter((p) => p.papel === "admin" && p.ativo).length;

describe("o último administrador ativo nunca some", () => {
  it("dois admins se desativando ao mesmo tempo: sobra um", async () => {
    await Promise.allSettled([uc.alterar(atorA, B, { ativo: false }), uc.alterar(atorB, A, { ativo: false })]);
    expect(await admins()).toBeGreaterThanOrEqual(1);
  });
  it("dois admins se rebaixando ao mesmo tempo: sobra um", async () => {
    await Promise.allSettled([uc.alterar(atorA, B, { papel: "vendedor" }), uc.alterar(atorB, A, { papel: "vendedor" })]);
    expect(await admins()).toBeGreaterThanOrEqual(1);
  });
  it("com outro admin ativo, o admin pode se desativar", async () => {
    await uc.alterar(atorA, A, { ativo: false });
    expect(await admins()).toBe(1);
  });
});

describe("alterar só aceita o que é válido", () => {
  it("ativo precisa ser booleano de verdade (\"false\" não passa)", async () => {
    for (const ruim of ["false", 0, null, "true"]) {
      await expect(uc.alterar(atorA, B, { ativo: ruim } as never)).rejects.toThrow(ConfigInvalidaError);
    }
    expect((await perfis.buscar(B))!.ativo).toBe(true);
  });
  it("nome e whatsapp com tipo errado viram erro de validação, não exceção", async () => {
    await expect(uc.alterar(atorA, B, { nome: 123 } as never)).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.alterar(atorA, B, { whatsapp: 5511999990000 } as never)).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.alterar(atorA, B, { nome: "x".repeat(300) })).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.alterar(atorA, B, { nome: "Be\u0000to" })).rejects.toThrow(ConfigInvalidaError);
  });
  it("campos extras do formulário são ignorados (id, email, etc.)", async () => {
    await uc.alterar(atorA, B, { nome: "Novo", id: "evil", email: "e@e.com", papel: "vendedor" } as never);
    const p = (await perfis.buscar(B))!;
    expect(p).toMatchObject({ id: B, email: "b@x.com", nome: "Novo", papel: "vendedor" });
    expect(await perfis.buscar("evil")).toBeNull();
  });
  it("id do alvo precisa ser uuid", async () => {
    await expect(uc.alterar(atorA, "nao-e-uuid", { ativo: false })).rejects.toThrow(ConfigInvalidaError);
  });
});

describe("criar", () => {
  const dados = { nome: "Caio", email: "caio@x.com", senha: "senha-forte-1", papel: "vendedor" as const };
  it("campos com tipo errado viram erro de validação, não exceção", async () => {
    for (const ruim of [{ nome: 5 }, { email: 5 }, { senha: 5 }, { whatsapp: 5 }, { nome: "x".repeat(300) }, { email: "a@b.co\u0000m" }]) {
      await expect(uc.criar(atorA, { ...dados, ...ruim } as never)).rejects.toThrow(ConfigInvalidaError);
    }
  });
  it("se o perfil falhar e a remoção do login também, o erro original aparece", async () => {
    perfis.falharAoCriar = true; auth.falharRemocao = true;
    await expect(uc.criar(atorA, dados)).rejects.toThrow("falha ao gravar perfil");
  });
});

describe("ResolverAtor (arquivo próprio)", () => {
  it("funciona", async () => {
    expect(await new ResolverAtor(perfis).execute(A)).toEqual(atorA);
  });
});
