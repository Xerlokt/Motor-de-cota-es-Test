import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { NavLink } from "@/presentation/ui/nav-link";

const ABAS = [
  ["regionais", "Regionais"], ["bases", "Bases"], ["servicos", "Serviços"], ["adicionais", "Adicionais"],
  ["planos", "Planos"], ["tabelas", "Tabelas de preços"], ["usuarios", "Usuários"],
] as const;

export default async function ConfiguracaoLayout({ children }: { children: React.ReactNode }) {
  await exigirAdminNaPagina(); // só administrador; vendedor volta ao início
  return (
    <>
      <div className="cabeca"><div><h1>Configuração</h1><p className="suave">Tudo que o cotador usa vem daqui: nada fica fixo no código.</p></div></div>
      <nav className="abas" aria-label="Configuração">
        {ABAS.map(([rota, nome]) => <NavLink key={rota} href={`/configuracao/${rota}`}>{nome}</NavLink>)}
      </nav>
      {children}
    </>
  );
}
