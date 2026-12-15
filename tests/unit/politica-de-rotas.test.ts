import { describe, it, expect } from "vitest";
import { caminhoSeguro, decidirAcesso } from "@/application/politica-de-rotas";
import type { Ator } from "@/domain/acesso";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };
const vendedor: Ator = { id: "v", nome: "Vera", papel: "vendedor", ativo: true };
const inativo: Ator = { ...vendedor, ativo: false };

describe("decidirAcesso: sem login", () => {
  it("rotas públicas passam: login e proposta pública", () => {
    for (const p of ["/login", "/p/abc-123", "/p/abc-123/"]) expect(decidirAcesso(p, { sessao: false })).toEqual({ tipo: "permitir" });
  });
  it("todo o resto exige login e volta para onde o usuário queria ir", () => {
    expect(decidirAcesso("/configuracao/tabelas", { sessao: false })).toEqual({ tipo: "redirecionar", para: "/login?next=%2Fconfiguracao%2Ftabelas" });
    expect(decidirAcesso("/", { sessao: false })).toEqual({ tipo: "redirecionar", para: "/login" });
    for (const p of ["/negociacoes", "/cotacoes", "/configuracao", "/qualquer-coisa"]) {
      expect(decidirAcesso(p, { sessao: false }).tipo).toBe("redirecionar");
    }
  });
  it("APIs sem login devolvem 401, não redirecionam", () => {
    expect(decidirAcesso("/api/configuracao/tabelas", { sessao: false })).toEqual({ tipo: "negar", status: 401 });
  });
});

describe("decidirAcesso: com login", () => {
  it("vendedor usa o sistema, mas não a Configuração (403)", () => {
    expect(decidirAcesso("/negociacoes", { sessao: true, ator: vendedor })).toEqual({ tipo: "permitir" });
    for (const p of ["/configuracao", "/configuracao/usuarios", "/configuracao/", "/Configuracao", "/CONFIGURACAO/planos", "//configuracao"]) {
      expect(decidirAcesso(p, { sessao: true, ator: vendedor }), p).toEqual({ tipo: "negar", status: 403 });
    }
    expect(decidirAcesso("/api/configuracao/x", { sessao: true, ator: vendedor })).toEqual({ tipo: "negar", status: 403 });
  });
  it("admin acessa tudo", () => {
    for (const p of ["/", "/configuracao", "/configuracao/tabelas", "/api/configuracao/x"]) {
      expect(decidirAcesso(p, { sessao: true, ator: admin })).toEqual({ tipo: "permitir" });
    }
  });
  it("prefixo parecido não vira área de admin por engano nem escapa dela", () => {
    expect(decidirAcesso("/configuracaoX", { sessao: true, ator: vendedor })).toEqual({ tipo: "permitir" });
    expect(decidirAcesso("/configuracao%2F..", { sessao: true, ator: vendedor })).toEqual({ tipo: "negar", status: 403 });
    expect(decidirAcesso("/configuracao/../configuracao", { sessao: true, ator: vendedor })).toEqual({ tipo: "negar", status: 403 });
  });
  it("login válido sem perfil, ou perfil desativado, não entra", () => {
    expect(decidirAcesso("/", { sessao: true, ator: null })).toEqual({ tipo: "redirecionar", para: "/login?erro=sem-acesso" });
    expect(decidirAcesso("/", { sessao: true, ator: inativo })).toEqual({ tipo: "redirecionar", para: "/login?erro=sem-acesso" });
    expect(decidirAcesso("/configuracao", { sessao: true, ator: { ...admin, ativo: false } })).toEqual({ tipo: "redirecionar", para: "/login?erro=sem-acesso" });
  });
  it("quem já está logado e abre /login vai para o início", () => {
    expect(decidirAcesso("/login", { sessao: true, ator: vendedor })).toEqual({ tipo: "redirecionar", para: "/" });
  });
  it("a proposta pública abre mesmo logado", () => {
    expect(decidirAcesso("/p/xyz", { sessao: true, ator: vendedor })).toEqual({ tipo: "permitir" });
  });
});

describe("caminhoSeguro (evita redirecionar para outro site)", () => {
  it("aceita só caminho interno", () => {
    expect(caminhoSeguro("/negociacoes?x=1")).toBe("/negociacoes?x=1");
    for (const ruim of ["https://evil.com", "//evil.com", "/" + String.fromCharCode(92) + "evil.com", "javascript:alert(1)", "", null, undefined, "negociacoes", "/login"]) {
      expect(caminhoSeguro(ruim as string | null | undefined), String(ruim)).toBe("/");
    }
  });
});

describe("decidirAcesso no proxy (perfil ainda não verificado)", () => {
  const proxy = (caminho: string, sessao: boolean) => decidirAcesso(caminho, { sessao, perfilVerificado: false });
  it("sem sessão faz o mesmo que sempre: login ou 401", () => {
    expect(proxy("/configuracao", false)).toEqual({ tipo: "redirecionar", para: "/login?next=%2Fconfiguracao" });
    expect(proxy("/api/x", false)).toEqual({ tipo: "negar", status: 401 });
    expect(proxy("/login", false)).toEqual({ tipo: "permitir" });
  });
  it("com sessão deixa passar: papel e perfil ativo são conferidos depois, perto dos dados", () => {
    expect(proxy("/configuracao", true)).toEqual({ tipo: "permitir" });
    expect(proxy("/negociacoes", true)).toEqual({ tipo: "permitir" });
    expect(proxy("/login", true)).toEqual({ tipo: "permitir" }); // quem sabe se é ativo é o layout
  });
});
