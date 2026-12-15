/** Só leitura: carrega o catálogo do banco e roda os 10 casos de conferência do dados.json. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pgClient } from "../src/infrastructure/sql/pg-client";
import { SqlCatalogRepository } from "../src/infrastructure/sql/sql-catalog-repository";
import { calcularCotacao, type CotacaoEntrada } from "../src/domain/calcular-cotacao";

const raiz = resolve(import.meta.dirname, "..");
for (const arq of [".env.local", ".env"]) {
  try { process.loadEnvFile(resolve(raiz, arq)); } catch { /* opcional */ }
}
if (!process.env.DATABASE_URL) { console.error("Defina DATABASE_URL."); process.exit(1); }

const sql = pgClient(process.env.DATABASE_URL);
try {
  const catalogo = await new SqlCatalogRepository(sql).carregar();
  const faixas = catalogo.tabelas.reduce((n, t) => n + t.faixas.length, 0);
  console.log(`Catálogo: ${catalogo.regionais.length} regionais, ${catalogo.bases.length} bases, ${catalogo.planos.length} planos, ${catalogo.tabelas.length} tabelas, ${faixas} faixas`);

  const dados = JSON.parse(readFileSync(resolve(raiz, "dados.json"), "utf-8"));
  let falhas = 0;
  for (const caso of dados.casos_de_conferencia.casos) {
    const r = calcularCotacao(catalogo, caso.entrada as CotacaoEntrada);
    const e = caso.esperado;
    let ok = r.status === e.status;
    if (ok && r.status === "ok") {
      ok = r.participacao.valor_centavos === e.participacao.valor_centavos &&
        e.planos.every((pe: any, i: number) => {
          const p = r.planos[i];
          return !!p && p.plano === pe.plano && p.mensalidade_final_centavos === pe.mensalidade_final_centavos &&
            p.mensalidade_original_centavos === pe.mensalidade_original_centavos && p.servicos.length === pe.qtd_servicos;
        }) && r.planos.length === e.planos.length;
    } else if (ok && r.status === "fora_da_tabela") {
      ok = r.motivo === e.motivo;
    }
    if (!ok) falhas++;
    console.log(`${ok ? "OK    " : "FALHOU"} ${caso.id}  ${caso.titulo}`);
  }
  console.log(falhas === 0 ? "\nTodos os 10 casos batem lendo do Supabase." : `\n${falhas} caso(s) divergiram.`);
  process.exitCode = falhas === 0 ? 0 : 1;
} finally {
  await sql.close();
}
