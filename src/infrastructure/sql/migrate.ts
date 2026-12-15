import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SqlClient } from "./sql-client";

/** Aplica, em ordem, as migrations .sql que ainda não rodaram. Cada uma é atômica. */
export async function migrar(sql: SqlClient, pasta: string): Promise<string[]> {
  await sql.exec("create table if not exists schema_migrations (nome text primary key, aplicada_em timestamptz not null default now())");
  // Sem RLS, o PostgREST do Supabase deixaria a tabela aberta para a chave anon.
  await sql.exec("alter table schema_migrations enable row level security");
  const feitas = new Set((await sql.query<{ nome: string }>("select nome from schema_migrations")).map((r) => r.nome));
  const aplicadas: string[] = [];

  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
    if (feitas.has(arquivo)) continue;
    const script = readFileSync(join(pasta, arquivo), "utf-8");
    try {
      await sql.transaction(async (tx) => {
        await tx.exec(script);
        await tx.query("insert into schema_migrations (nome) values ($1)", [arquivo]);
      });
    } catch (e) {
      throw new Error(`Falha na migration ${arquivo}: ${(e as Error).message}`);
    }
    aplicadas.push(arquivo);
  }
  return aplicadas;
}
