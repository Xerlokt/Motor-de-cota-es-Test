import Link from "next/link";
import { sair } from "@/app/login/actions";
import { MARCA } from "@/presentation/marca";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { NavLink } from "@/presentation/ui/nav-link";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ator = await exigirAtorNaPagina();
  return (
    <>
      <header className="topo">
        <div className="topo-in">
          <Link href="/" className="marca"><i>R</i><span>{MARCA.nome}<small>{MARCA.assinatura}</small></span></Link>
          <nav className="nav" aria-label="Principal">
            <NavLink href="/" exato>Início</NavLink>
            <NavLink href="/negociacoes">Negociações</NavLink>
            <NavLink href="/cotacoes">Cotações</NavLink>
            {ator.papel === "admin" ? <NavLink href="/configuracao">Configuração</NavLink> : null}
          </nav>
          <div className="usuario">
            <span>{ator.nome} · {ator.papel === "admin" ? "Administrador" : "Vendedor"}</span>
            <form action={sair}><button className="botao sec mini" type="submit">Sair</button></form>
          </div>
        </div>
      </header>
      <div className="pagina">{children}</div>
    </>
  );
}
