/**
 * Cria um login + perfil (para o primeiro admin e usuários de teste).
 * Uso: npm run user:criar -- email@x.com "Nome" admin|vendedor [whatsapp]
 * A senha vem de USER_PASSWORD (ambiente) ou é gerada e mostrada uma vez.
 */
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { pgClient } from "../src/infrastructure/sql/pg-client";
import { SqlPerfilRepository } from "../src/infrastructure/sql/sql-perfil-repository";

const raiz = resolve(import.meta.dirname, "..");
for (const arq of [".env.local", ".env"]) { try { process.loadEnvFile(resolve(raiz, arq)); } catch { /* opcional */ } }

const [email, nome, papel, whatsapp] = process.argv.slice(2);
if (!email || !nome || (papel !== "admin" && papel !== "vendedor")) {
  console.error('Uso: npm run user:criar -- email "Nome" admin|vendedor [whatsapp]'); process.exit(1);
}
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave, DATABASE_URL: banco } = process.env;
if (!url || !chave || !banco) { console.error("Faltam NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY ou DATABASE_URL no .env.local"); process.exit(1); }

const senha = process.env.USER_PASSWORD ?? randomBytes(9).toString("base64url");
const supabase = createClient(url, chave, { auth: { autoRefreshToken: false, persistSession: false } });
const sql = pgClient(banco);
try {
  const { data, error } = await supabase.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) { console.error("Falhou ao criar o login:", error?.message); process.exit(1); }
  try {
    await new SqlPerfilRepository(sql).criar({ id: data.user.id, nome, email, papel, ativo: true, ...(whatsapp ? { whatsapp } : {}) });
  } catch (e) {
    await supabase.auth.admin.deleteUser(data.user.id); // não deixa login sem perfil
    throw e;
  }
  console.log(`Criado ${papel}: ${email}${process.env.USER_PASSWORD ? "" : `  senha: ${senha}`}`);
} finally { await sql.close?.(); }
