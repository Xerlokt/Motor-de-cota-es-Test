/**
 * Troca a senha de um login que já existe.
 * Uso: $env:USER_PASSWORD="nova-senha"; npm run user:senha -- email@x.com
 * A senha vem só do ambiente (nunca é impressa nem vai para o Git).
 */
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const raiz = resolve(import.meta.dirname, "..");
for (const arq of [".env.local", ".env"]) { try { process.loadEnvFile(resolve(raiz, arq)); } catch { /* opcional */ } }

const email = process.argv[2]?.trim().toLowerCase();
const senha = process.env.USER_PASSWORD;
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave } = process.env;
if (!email || !senha) { console.error("Uso: $env:USER_PASSWORD=\"nova-senha\"; npm run user:senha -- email@x.com"); process.exit(1); }
if (senha.length < 8) { console.error("A senha precisa ter pelo menos 8 caracteres."); process.exit(1); }
if (!url || !chave) { console.error("Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY no .env.local"); process.exit(1); }

const supabase = createClient(url, chave, { auth: { autoRefreshToken: false, persistSession: false } });
let id: string | undefined;
for (let pagina = 1; !id; pagina++) {
  const { data, error } = await supabase.auth.admin.listUsers({ page: pagina, perPage: 200 });
  if (error) { console.error("Falhou ao listar logins:", error.message); process.exit(1); }
  id = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
  if (data.users.length < 200) break;
}
if (!id) { console.error(`Nenhum login com o e-mail ${email}`); process.exit(1); }
const { error } = await supabase.auth.admin.updateUserById(id, { password: senha });
if (error) { console.error("Falhou ao trocar a senha:", error.message); process.exit(1); }
console.log(`Senha trocada: ${email}`);
