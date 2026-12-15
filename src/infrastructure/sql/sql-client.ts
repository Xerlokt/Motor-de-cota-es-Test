/** A única coisa que os repositórios SQL conhecem do banco. */
export interface SqlClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Roda um script com vários comandos (migrations). */
  exec(sql: string): Promise<void>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}
