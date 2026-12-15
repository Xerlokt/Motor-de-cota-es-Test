/**
 * Uso:  npm run db:migrate           aplica as migrations
 *       npm run db:seed              carrega o dados.json (recusa se o catálogo já tem dados)
 *       npm run db:seed -- --force   substitui o catálogo inteiro (apaga edições feitas na Configuração!)
 * Lê DATABASE_URL do ambiente (.env.local ou .env, fora do Git).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pgClient } from "../src/infrastructure/sql/pg-client";
import { migrar } from "../src/infrastructure/sql/migrate";
import { seedCatalogo } from "../src/infrastructure/sql/seed-catalogo";
import type { Catalogo } from "../src/domain/types";

const raiz = resolve(import.meta.dirname, "..");
for (const arq of [".env.local", ".env"]) {
  try { process.loadEnvFile(resolve(raiz, arq)); } catch { /* arquivo opcional */ }
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL (veja .env.example).");
  process.exit(1);
}

const [comando, ...flags] = process.argv.slice(2);
const sql = pgClient(url);
try {
  if (comando === "migrate") {
    const feitas = await migrar(sql, resolve(raiz, "supabase/migrations"));
    console.log(feitas.length ? `Aplicadas: ${feitas.join(", ")}` : "Nada a aplicar.");
  } else if (comando === "seed") {
    const [{ total }] = await sql.query<{ total: string }>("select count(*) as total from regionais") as [{ total: string }];
    if (Number(total) > 0 && !flags.includes("--force")) {
      console.error("O catálogo já tem dados. Use --force para substituí-lo (apaga edições da Configuração).");
      process.exit(1);
    }
    const dados = JSON.parse(readFileSync(resolve(raiz, "dados.json"), "utf-8")) as Catalogo;
    await seedCatalogo(sql, dados);
    console.log("Catálogo carregado do dados.json.");
  } else {
    console.error("Comando: migrate | seed");
    process.exit(1);
  }
} finally {
  await sql.close();
}
