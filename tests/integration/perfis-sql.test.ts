import { describe, it, expect, beforeAll } from "vitest";
import { bancoDeTeste } from "../helpers/db";
import { SqlPerfilRepository } from "@/infrastructure/sql/sql-perfil-repository";

const ANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const VERA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let ctx: Awaited<ReturnType<typeof bancoDeTeste>>;
let repo: SqlPerfilRepository;

beforeAll(async () => {
  ctx = await bancoDeTeste();
  await ctx.sql.query("insert into auth.users (id, email) values ($1,'ana@x.com'), ($2,'vera@x.com')", [ANA, VERA]);
  repo = new SqlPerfilRepository(ctx.sql);
}, 60_000);

describe("SqlPerfilRepository", () => {
  it("cria, busca e lista", async () => {
    await repo.criar({ id: ANA, nome: "Ana", email: "ana@x.com", papel: "admin", ativo: true });
    await repo.criar({ id: VERA, nome: "Vera", email: "vera@x.com", papel: "vendedor", ativo: true, whatsapp: "5511999990000" });
    expect(await repo.buscar(VERA)).toEqual({ id: VERA, nome: "Vera", email: "vera@x.com", papel: "vendedor", ativo: true, whatsapp: "5511999990000" });
    expect(await repo.buscar(ANA)).toEqual({ id: ANA, nome: "Ana", email: "ana@x.com", papel: "admin", ativo: true });
    expect((await repo.listar()).map((p) => p.nome)).toEqual(["Ana", "Vera"]);
    expect(await repo.buscar("cccccccc-cccc-4ccc-8ccc-cccccccccccc")).toBeNull();
  });
  it("atualiza só o que veio e conta admins ativos", async () => {
    expect(await repo.alterar(VERA, { papel: "admin" })).toBe("ok");
    expect((await repo.listar()).filter((p) => p.papel === "admin" && p.ativo)).toHaveLength(2);
    expect(await repo.alterar(VERA, { ativo: false })).toBe("ok");
    expect((await repo.listar()).filter((p) => p.papel === "admin" && p.ativo)).toHaveLength(1);
    expect(await repo.buscar(VERA)).toMatchObject({ papel: "admin", ativo: false, nome: "Vera", whatsapp: "5511999990000" });
  });
  it("papel inválido é recusado pelo banco", async () => {
    await expect(ctx.sql.query("update perfis set papel = 'dono'")).rejects.toThrow();
  });
  it("só existe perfil de quem existe no login (FK) e apagar o login apaga o perfil", async () => {
    await expect(repo.criar({ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", nome: "X", email: "x@x.com", papel: "vendedor", ativo: true })).rejects.toThrow();
    await ctx.sql.query("delete from auth.users where id = $1", [VERA]);
    expect(await repo.buscar(VERA)).toBeNull();
  });
});
