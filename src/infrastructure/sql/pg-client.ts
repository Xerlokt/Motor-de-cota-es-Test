import { Pool, type PoolClient } from "pg";
import type { SqlClient } from "./sql-client";

const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** SSL decidido pelo host de verdade (não por texto solto na URL) e sem `sslmode`, que sobrescreveria o `ssl`. */
export function prepararConexao(url: string): { connectionString: string; ssl: false | { rejectUnauthorized: boolean } } {
  const u = new URL(url);
  u.searchParams.delete("sslmode");
  const local = HOSTS_LOCAIS.has(u.hostname);
  // Criptografa sempre fora do local. Para validar o certificado em produção, informe a CA do Supabase.
  return { connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false } };
}

type Executor = { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };

function sobre(executor: Executor, transaction: SqlClient["transaction"]): SqlClient {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await executor.query(sql, params)).rows as T[];
    },
    async exec(sql: string) { await executor.query(sql); },
    transaction,
  };
}

/** Conexão direta ao Postgres do Supabase (DATABASE_URL). Só roda no servidor. */
export function pgClient(url: string, opcoes: { max?: number } = {}): SqlClient & { close(): Promise<void> } {
  const pool = new Pool({ ...prepararConexao(url), max: opcoes.max ?? 5 });
  // Sem isto, uma conexão ociosa que cai (reinício do banco) derruba o processo.
  pool.on("error", (e) => console.error("[pg] conexão ociosa falhou:", e.message));

  const client = sobre(pool, async (fn) => {
    const c: PoolClient = await pool.connect();
    let falha: Error | undefined;
    try {
      await c.query("begin");
      const r = await fn(sobre(c, () => { throw new Error("transação aninhada não suportada"); }));
      await c.query("commit");
      return r;
    } catch (e) {
      falha = e as Error;
      await c.query("rollback").catch(() => { /* conexão morta: o erro original é o que importa */ });
      throw e;
    } finally {
      c.release(falha); // com erro, descarta a conexão em vez de devolvê-la ao pool
    }
  });
  return Object.assign(client, { close: () => pool.end() });
}
