import "server-only";
import { createClient } from "@supabase/supabase-js";
import { ConfigurarCatalogo } from "@/application/use-cases/configurar-catalogo";
import { GerarCotacao } from "@/application/use-cases/gerar-cotacao";
import { GerenciarUsuarios } from "@/application/use-cases/gerenciar-usuarios";
import { ResolverAtor } from "@/application/use-cases/resolver-ator";
import { CotarNegociacao } from "@/application/use-cases/cotar-negociacao";
import { Negociacoes } from "@/application/use-cases/negociacoes";
import { Painel } from "@/application/use-cases/painel";
import { ObterProposta } from "@/application/use-cases/obter-proposta";
import { systemClock } from "@/application/ports/clock";
import { CachedCatalogRepository } from "./cache/cached-catalog-repository";
import { SupabaseAuthAdmin, type ClienteAdminDoAuth } from "./supabase/supabase-auth-admin";
import { ParallelumFipeGateway } from "./fipe/parallelum-fipe-gateway";
import { SqlNegociacaoRepository } from "./sql/sql-negociacao-repository";
import { pgClient } from "./sql/pg-client";
import { SqlCatalogRepository } from "./sql/sql-catalog-repository";
import { SqlCatalogWriter } from "./sql/sql-catalog-writer";
import { SqlCotacaoRepository } from "./sql/sql-cotacao-repository";
import { SqlPerfilRepository } from "./sql/sql-perfil-repository";

/** Monta as dependências uma vez por processo (sobrevive ao hot reload em dev). Só roda no servidor. */
function montar() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada (veja .env.example)");

  const sql = pgClient(url, { max: Number(process.env.DATABASE_POOL_MAX ?? 3) });
  const catalogoDoBanco = new SqlCatalogRepository(sql);
  // Cotar usa o catálogo em cache (60 s); a Configuração invalida o cache desta instância ao salvar.
  const catalogoParaCotar = new CachedCatalogRepository(catalogoDoBanco, 60_000);
  const perfis = new SqlPerfilRepository(sql);
  const negociacoes = new SqlNegociacaoRepository(sql);
  const cotacoes = new SqlCotacaoRepository(sql);

  const authAdmin = new SupabaseAuthAdmin((): ClienteAdminDoAuth => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chave = process.env.SUPABASE_SECRET_KEY;
    if (!supabaseUrl || !chave) throw new Error("SUPABASE_SECRET_KEY não configurada: não dá para criar logins");
    return createClient(supabaseUrl, chave, { auth: { autoRefreshToken: false, persistSession: false } }) as unknown as ClienteAdminDoAuth;
  });

  return {
    sql,
    perfis,
    catalogoParaCotar,
    resolverAtor: new ResolverAtor(perfis),
    configurar: new ConfigurarCatalogo(catalogoDoBanco, new SqlCatalogWriter(sql), () => catalogoParaCotar.invalidar()),
    usuarios: new GerenciarUsuarios(perfis, authAdmin),
    gerarCotacao: new GerarCotacao(catalogoParaCotar, cotacoes, systemClock),
    cotacoes,
    negociacoes: new Negociacoes(negociacoes, systemClock),
    cotar: new CotarNegociacao(negociacoes, catalogoParaCotar, cotacoes, systemClock),
    painel: new Painel(negociacoes, cotacoes, systemClock),
    proposta: new ObterProposta(cotacoes, negociacoes, perfis, systemClock),
    fipe: new ParallelumFipeGateway(),
  };
}

type Container = ReturnType<typeof montar>;
const global = globalThis as unknown as { __motorCotacoes?: Container };

export function container(): Container {
  return (global.__motorCotacoes ??= montar());
}
