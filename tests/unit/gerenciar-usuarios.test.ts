import { describe, it, expect, beforeEach } from "vitest";
import { GerenciarUsuarios } from "@/application/use-cases/gerenciar-usuarios";
import { ResolverAtor } from "@/application/use-cases/resolver-ator";
import { AcessoNegadoError, ConfigInvalidaError, NaoAutenticadoError } from "@/application/errors";
import { InMemoryPerfilRepository } from "@/infrastructure/memory/in-memory-perfil-repository";
import type { AuthAdmin } from "@/application/ports/auth-admin";
import type { Ator } from "@/domain/acesso";

const ANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const VERA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const admin: Ator = { id: ANA, nome: "Ana", papel: "admin", ativo: true };
const vendedor: Ator = { id: VERA, nome: "Vera", papel: "vendedor", ativo: true };

class FakeAuth implements AuthAdmin {
  criados: string[] = []; removidos: string[] = []; falharCriacao = false;
  async criarUsuario({ email }: { email: string; senha: string }) {
    if (this.falharCriacao) throw new Error("e-mail já cadastrado");
    const id = `00000000-0000-4000-8000-${String(this.criados.length + 1).padStart(12, "0")}`;
    this.criados.push(email); return { id };
  }
  async removerUsuario(id: string) { this.removidos.push(id); }
}

let perfis: InMemoryPerfilRepository; let auth: FakeAuth; let uc: GerenciarUsuarios;
beforeEach(async () => {
  perfis = new InMemoryPerfilRepository([
    { id: ANA, nome: "Ana", email: "ana@x.com", papel: "admin", ativo: true },
    { id: VERA, nome: "Vera", email: "vera@x.com", papel: "vendedor", ativo: true, whatsapp: "5511999990000" },
  ]);
  auth = new FakeAuth(); uc = new GerenciarUsuarios(perfis, auth);
});
const novo = { nome: "Caio", email: "caio@x.com", senha: "senha-forte-1", papel: "vendedor" as const, whatsapp: "5511988887777" };

describe("ResolverAtor", () => {
  it("vira ator a partir do perfil; sem perfil, null", async () => {
    const r = new ResolverAtor(perfis);
    expect(await r.execute(ANA)).toEqual({ id: ANA, nome: "Ana", papel: "admin", ativo: true });
    expect(await r.execute("cccccccc-cccc-4ccc-8ccc-cccccccccccc")).toBeNull();
  });
});

describe("GerenciarUsuarios: só administrador", () => {
  it("vendedor e anônimo não listam, criam nem alteram", async () => {
    await expect(uc.listar(vendedor)).rejects.toThrow(AcessoNegadoError);
    await expect(uc.criar(vendedor, novo)).rejects.toThrow(AcessoNegadoError);
    await expect(uc.alterar(vendedor, VERA, { papel: "admin" })).rejects.toThrow(AcessoNegadoError);
    await expect(uc.listar(null)).rejects.toThrow(NaoAutenticadoError);
    expect(auth.criados).toEqual([]);
    expect((await perfis.listar()).find((p) => p.id === VERA)!.papel).toBe("vendedor");
  });
});

describe("criar", () => {
  it("cria o login e o perfil", async () => {
    const p = await uc.criar(admin, novo);
    expect(p).toMatchObject({ nome: "Caio", email: "caio@x.com", papel: "vendedor", ativo: true, whatsapp: "5511988887777" });
    expect(auth.criados).toEqual(["caio@x.com"]);
    expect((await uc.listar(admin)).map((x) => x.nome)).toContain("Caio");
  });
  it("valida nome, e-mail, senha, papel e WhatsApp antes de criar o login", async () => {
    for (const ruim of [{ nome: " " }, { email: "sem-arroba" }, { senha: "curta" }, { papel: "dono" }, { whatsapp: "abc" }]) {
      await expect(uc.criar(admin, { ...novo, ...ruim } as never)).rejects.toThrow(ConfigInvalidaError);
    }
    expect(auth.criados).toEqual([]);
  });
  it("se o login não puder ser criado, não cria perfil", async () => {
    auth.falharCriacao = true;
    await expect(uc.criar(admin, novo)).rejects.toThrow("e-mail já cadastrado");
    expect(await perfis.listar()).toHaveLength(2);
  });
  it("se gravar o perfil falhar, desfaz o login criado", async () => {
    perfis.falharAoCriar = true;
    await expect(uc.criar(admin, novo)).rejects.toThrow();
    expect(auth.removidos).toHaveLength(1);
  });
});

describe("alterar", () => {
  it("troca papel, desativa e edita dados de outro usuário", async () => {
    await uc.alterar(admin, VERA, { papel: "admin", whatsapp: "5511900000000" });
    expect(await perfis.buscar(VERA)).toMatchObject({ papel: "admin", whatsapp: "5511900000000" });
    await uc.alterar(admin, VERA, { ativo: false });
    expect((await perfis.buscar(VERA))!.ativo).toBe(false);
  });
  it("nunca deixa o sistema sem administrador ativo", async () => {
    await expect(uc.alterar(admin, ANA, { papel: "vendedor" })).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.alterar(admin, ANA, { ativo: false })).rejects.toThrow(ConfigInvalidaError);
    expect((await perfis.buscar(ANA))).toMatchObject({ papel: "admin", ativo: true });
  });
  it("com outro admin ativo, dá para rebaixar um deles", async () => {
    await uc.alterar(admin, VERA, { papel: "admin" });
    await uc.alterar(admin, ANA, { papel: "vendedor" });
    expect((await perfis.buscar(ANA))!.papel).toBe("vendedor");
  });
  it("usuário inexistente é erro claro", async () => {
    await expect(uc.alterar(admin, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", { ativo: false })).rejects.toThrow(ConfigInvalidaError);
  });
});
