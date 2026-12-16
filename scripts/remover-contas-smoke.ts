/**
 * Apaga as contas de teste automatizado (smoke-*@teste.com): login no Supabase Auth e perfil.
 * Rode DEPOIS do último smoke e de `npm run db:limpar-testes -- --sim` (o perfil com negociações não sai).
 * Uso: npm run user:remover-smoke -- --sim
 */
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { pgClient } from "../src/infrastructure/sql/pg-client";

if (!process.argv.includes("--sim")) { console.error("Isto apaga as contas smoke-*@teste.com. Rode com --sim para confirmar."); process.exit(1); }
process.loadEnvFile(resolve(import.meta.dirname, "..", ".env.local"));
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave, DATABASE_URL: banco } = process.env;
if (!url || !chave || !banco) { console.error("Faltam variáveis no .env.local"); process.exit(1); }

const supabase = createClient(url, chave, { auth: { autoRefreshToken: false, persistSession: false } });
const sql = pgClient(banco);
try {
  const alvos = await sql.query<{ id: string; email: string }>(`select id, email from perfis where email like 'smoke-%@teste.com'`);
  for (const a of alvos) {
    const { error } = await supabase.auth.admin.deleteUser(a.id);
    if (error && !/not found/i.test(error.message)) { console.error(`Falhou em ${a.email}:`, error.message); continue; }
    await sql.query(`delete from perfis where id = $1`, [a.id]);
    console.log(`Removida: ${a.email}`);
  }
  if (!alvos.length) console.log("Nenhuma conta smoke encontrada.");
} finally { await sql.close?.(); }
