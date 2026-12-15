import { describe, it, expect, beforeAll } from "vitest";
import { bancoDeTeste } from "../helpers/db";
import { catalogo } from "../helpers/dados";
import { seedCatalogo } from "@/infrastructure/sql/seed-catalogo";
import { SqlCatalogRepository } from "@/infrastructure/sql/sql-catalog-repository";
import { SqlCatalogWriter } from "@/infrastructure/sql/sql-catalog-writer";
import { SqlPerfilRepository } from "@/infrastructure/sql/sql-perfil-repository";
import { ConfigurarCatalogo } from "@/application/use-cases/configurar-catalogo";
import { ConfigInvalidaError } from "@/application/errors";
import { validarCatalogo } from "@/domain/config/validar-catalogo";
import type { Ator } from "@/domain/acesso";
import type { Plano } from "@/domain/types";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };
let ctx: Awaited<ReturnType<typeof bancoDeTeste>>;
let leitura: SqlCatalogRepository; let writer: SqlCatalogWriter; let uc: ConfigurarCatalogo;

beforeAll(async () => {
  ctx = await bancoDeTeste();
  await seedCatalogo(ctx.sql, catalogo);
  leitura = new SqlCatalogRepository(ctx.sql); writer = new SqlCatalogWriter(ctx.sql);
  uc = new ConfigurarCatalogo(leitura, writer);
}, 120_000);

describe("catálogo no banco: integridade", () => {
  it("remover pelo writer, sem passar pela validação, o que está em uso falha com erro claro e não apaga vínculos", async () => {
    const antes = await leitura.carregar();
    await expect(writer.editar(() => ({ tipo: "remover", agregado: "regionais", id: "sul" }))).rejects.toThrow(ConfigInvalidaError);
    await expect(writer.editar(() => ({ tipo: "remover", agregado: "servicos", id: "colisao" }))).rejects.toThrow(ConfigInvalidaError);
    expect(await leitura.carregar()).toEqual(antes);
  });
  it("remover e salvar ao mesmo tempo: no máximo um passa e o catálogo continua válido", async () => {
    await uc.salvar(admin, "regionais", { id: "exterior", nome: "Exterior", ufs: [] });
    const plano = structuredClone((await leitura.carregar()).planos[0]!) as Plano;
    plano.regionais.push("exterior"); plano.composicao["exterior"] = { servicos: [], adicionais: [] };
    const r = await Promise.allSettled([uc.remover(admin, "regionais", "exterior"), uc.salvar(admin, "planos", plano)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(validarCatalogo(await leitura.carregar())).toEqual([]);
  });
});

describe("perfis no banco", () => {
  const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  it("dois admins se desativando ao mesmo tempo: sobra um", async () => {
    await ctx.sql.query("insert into auth.users (id, email) values ($1,'a@x.com'), ($2,'b@x.com')", [A, B]);
    const perfis = new SqlPerfilRepository(ctx.sql);
    await perfis.criar({ id: A, nome: "Ana", email: "a@x.com", papel: "admin", ativo: true });
    await perfis.criar({ id: B, nome: "Beto", email: "b@x.com", papel: "admin", ativo: true });
    const r = await Promise.all([perfis.alterar(A, { ativo: false }), perfis.alterar(B, { ativo: false })]);
    expect(r.sort()).toEqual(["ok", "ultimo_admin"]);
    expect((await perfis.listar()).filter((p) => p.ativo)).toHaveLength(1);
    expect(await perfis.alterar("cccccccc-cccc-4ccc-8ccc-cccccccccccc", { ativo: false })).toBe("nao_encontrado");
  });
});

describe("privilégios: o navegador (anon/authenticated) não toca nas tabelas", () => {
  it("nenhum privilégio para anon e authenticated em nenhuma tabela do public", async () => {
    const abertas = await ctx.sql.query<{ tabela: string; papel: string }>(
      `select c.relname as tabela, r.rolname as papel
         from pg_class c join pg_namespace n on n.oid = c.relnamespace, pg_roles r
        where n.nspname = 'public' and c.relkind = 'r' and r.rolname in ('anon', 'authenticated')
          and (has_table_privilege(r.rolname, c.oid, 'select') or has_table_privilege(r.rolname, c.oid, 'insert')
            or has_table_privilege(r.rolname, c.oid, 'update') or has_table_privilege(r.rolname, c.oid, 'delete'))`,
    );
    expect(abertas).toEqual([]);
  });
});
