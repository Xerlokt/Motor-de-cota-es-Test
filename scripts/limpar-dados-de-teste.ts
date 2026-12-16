/**
 * Apaga TODAS as negociações e cotações do banco do .env.local e reinicia a numeração.
 * Só para limpar dados de teste antes da entrega. Preserva catálogo e usuários.
 * Uso: npm run db:limpar-testes -- --sim
 */
import { resolve } from "node:path";
import { pgClient } from "../src/infrastructure/sql/pg-client";

if (!process.argv.includes("--sim")) { console.error("Isto apaga todas as negociações e cotações. Rode com --sim para confirmar."); process.exit(1); }
process.loadEnvFile(resolve(import.meta.dirname, "..", ".env.local"));
const sql = pgClient(process.env.DATABASE_URL!);
try {
  // Uma string só, sem parâmetros: executa como transação implícita. O gatilho de DELETE volta a ligar no fim.
  await sql.query(`
    alter table cotacoes disable trigger cotacoes_sem_delete;
    delete from cotacoes;
    alter table cotacoes enable trigger cotacoes_sem_delete;
    delete from negociacoes;
    alter table cotacoes alter column numero restart with 1;
    alter table negociacoes alter column numero restart with 1;
  `);
  console.log("Negociações e cotações apagadas; numeração reiniciada.");
} finally { await sql.close?.(); }
