import { describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { fileURLToPath } from "node:url";
import { migrar } from "@/infrastructure/sql/migrate";
import { comAuthFalso, pgliteClient } from "../helpers/db";

const pasta = fileURLToPath(new URL("../../supabase/migrations", import.meta.url));

describe("migrar", () => {
  it("aplica as migrations em ordem e registra cada uma", async () => {
    const sql = pgliteClient(await comAuthFalso(new PGlite()));
    const aplicadas = await migrar(sql, pasta);
    expect(aplicadas).toEqual(["0001_catalogo.sql", "0002_cotacoes.sql", "0003_perfis.sql", "0004_integridade_e_privilegios.sql", "0005_negociacoes.sql"]);
    const reg = await sql.query<{ nome: string }>("select nome from schema_migrations order by nome");
    expect(reg.map((r) => r.nome)).toEqual(aplicadas);
  });
  it("nenhuma tabela do public fica sem RLS depois de migrar (inclui schema_migrations)", async () => {
    const sql = pgliteClient(await comAuthFalso(new PGlite()));
    await migrar(sql, pasta);
    const sem = await sql.query<{ relname: string }>(
      "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
    );
    expect(sem).toEqual([]);
  });
  it("é idempotente: rodar de novo não aplica nada", async () => {
    const sql = pgliteClient(await comAuthFalso(new PGlite()));
    await migrar(sql, pasta);
    expect(await migrar(sql, pasta)).toEqual([]);
  });
  it("migration com erro desfaz tudo dela e não é registrada", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "mig-"));
    writeFileSync(join(dir, "0001_ruim.sql"), "create table a (id int); select * from nao_existe;");
    const sql = pgliteClient(await comAuthFalso(new PGlite()));
    await expect(migrar(sql, dir)).rejects.toThrow();
    expect(await sql.query("select nome from schema_migrations")).toEqual([]);
    await expect(sql.query("select * from a")).rejects.toThrow();
  });
});
