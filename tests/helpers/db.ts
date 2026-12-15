import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { SqlClient } from "@/infrastructure/sql/sql-client";

const pastaMigrations = fileURLToPath(new URL("../../supabase/migrations", import.meta.url));

/** Cliente SQL sobre o PGlite (Postgres em WASM) para testes de integração. */
export function pgliteClient(db: { query: PGlite["query"]; exec: PGlite["exec"]; transaction: PGlite["transaction"] }): SqlClient {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await db.query(sql, params)).rows as T[];
    },
    async exec(sql: string) { await db.exec(sql); },
    async transaction<R>(fn: (tx: SqlClient) => Promise<R>) {
      return db.transaction(async (tx) => fn(pgliteClient({ query: tx.query.bind(tx), exec: tx.exec.bind(tx), transaction: db.transaction.bind(db) } as never)));
    },
  };
}

/** O Supabase já traz auth.users; no PGlite criamos o mínimo para as chaves estrangeiras funcionarem. */
export async function comAuthFalso(db: PGlite) {
  // Papéis do Supabase e os privilégios que ele concede por padrão: a migration 0004 precisa tirá-los.
  await db.exec("create role anon nologin; create role authenticated nologin; alter default privileges in schema public grant all on tables to anon, authenticated;");
  await db.exec("create schema if not exists auth; create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text);");
  return db;
}

export async function bancoDeTeste() {
  const db = await comAuthFalso(new PGlite());
  for (const arquivo of readdirSync(pastaMigrations).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(pastaMigrations, arquivo), "utf-8"));
  }
  return { db, sql: pgliteClient(db) };
}
