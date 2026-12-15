import { describe, it, expect } from "vitest";
import { SupabaseAuthAdmin, type ClienteAdminDoAuth } from "@/infrastructure/supabase/supabase-auth-admin";
import { ConfigInvalidaError } from "@/application/errors";

const cliente = (admin: Partial<ClienteAdminDoAuth["auth"]["admin"]>): ClienteAdminDoAuth => ({
  auth: { admin: { createUser: async () => ({ data: { user: null }, error: null }), deleteUser: async () => ({ error: null }), ...admin } },
});

describe("SupabaseAuthAdmin", () => {
  it("cria o login já confirmado e devolve o id", async () => {
    let recebido: unknown;
    const auth = new SupabaseAuthAdmin(() => cliente({ createUser: async (a) => { recebido = a; return { data: { user: { id: "u-1" } }, error: null }; } }));
    expect(await auth.criarUsuario({ email: "a@x.com", senha: "senha-forte-1" })).toEqual({ id: "u-1" });
    expect(recebido).toEqual({ email: "a@x.com", password: "senha-forte-1", email_confirm: true });
  });
  it("e-mail já cadastrado vira erro de validação em português", async () => {
    const auth = new SupabaseAuthAdmin(() => cliente({ createUser: async () => ({ data: { user: null }, error: { message: "A user with this email address has already been registered", code: "email_exists", status: 422 } }) }));
    const erro = await auth.criarUsuario({ email: "a@x.com", senha: "senha-forte-1" }).catch((e) => e);
    expect(erro).toBeInstanceOf(ConfigInvalidaError);
    expect((erro as ConfigInvalidaError).problemas[0]!.campo).toBe("email");
  });
  it("outro erro do Supabase não vaza detalhe interno", async () => {
    const auth = new SupabaseAuthAdmin(() => cliente({ createUser: async () => ({ data: { user: null }, error: { message: "database error on host db-123.internal", code: "unexpected_failure", status: 500 } }) }));
    const erro = await auth.criarUsuario({ email: "a@x.com", senha: "senha-forte-1" }).catch((e) => e);
    expect(String((erro as Error).message)).not.toContain("db-123");
  });
  it("sem a chave secreta configurada, explica o que falta, sem vazar nada", async () => {
    const auth = new SupabaseAuthAdmin(() => { throw new Error("SUPABASE_SECRET_KEY não configurada"); });
    await expect(auth.criarUsuario({ email: "a@x.com", senha: "senha-forte-1" })).rejects.toThrow("SUPABASE_SECRET_KEY");
  });
  it("remove o login", async () => {
    let apagado = "";
    const auth = new SupabaseAuthAdmin(() => cliente({ deleteUser: async (id) => { apagado = id; return { error: null }; } }));
    await auth.removerUsuario("u-1");
    expect(apagado).toBe("u-1");
  });
});
