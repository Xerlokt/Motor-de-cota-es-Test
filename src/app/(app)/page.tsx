import Link from "next/link";
import { selectTabelaVigente } from "@/domain/services/tabela-vigente";
import { container } from "@/infrastructure/container";
import { dataParaBR, hojeEmSaoPaulo } from "@/presentation/formatacao";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";

export const dynamic = "force-dynamic";

export default async function Inicio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAtorNaPagina();
  const sp = await searchParams;
  const catalogo = await container().catalogoParaCotar.carregar();
  const hoje = hojeEmSaoPaulo();

  const vigentes = catalogo.regionais.map((r) => {
    try { return { regional: r.nome, tabela: selectTabelaVigente(catalogo.tabelas, r.id, hoje) }; }
    catch { return { regional: r.nome, tabela: null }; }
  });
  const faixas = catalogo.tabelas.reduce((n, t) => n + t.faixas.length, 0);

  return (
    <>
      <div className="cabeca">
        <div>
          <h1>Olá, {ator.nome.split(" ")[0]}</h1>
          <p className="suave">Hoje é {dataParaBR(hoje)}. Estas são as tabelas de preço em vigor.</p>
        </div>
        {ator.papel === "admin" ? <Link className="botao" href="/configuracao">Abrir a Configuração</Link> : null}
      </div>
      <Aviso erro={sp.erro} ok={sp.ok} />

      <div className="grade">
        <div className="cartao"><div className="numero">{catalogo.regionais.length}</div><div className="suave">regionais</div></div>
        <div className="cartao"><div className="numero">{catalogo.planos.length}</div><div className="suave">planos</div></div>
        <div className="cartao"><div className="numero">{catalogo.tabelas.length}</div><div className="suave">tabelas de preço ({faixas} faixas)</div></div>
      </div>

      <div className="cartao">
        <h2>Tabelas vigentes hoje</h2>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Regional</th><th>Tabela</th><th>Vigência</th></tr></thead>
            <tbody>
              {vigentes.map((v) => (
                <tr key={v.regional}>
                  <td>{v.regional}</td>
                  <td>{v.tabela ? v.tabela.nome : <span className="etiqueta ambar">sem tabela vigente</span>}</td>
                  <td>{v.tabela ? `${dataParaBR(v.tabela.vigente_de)} até ${dataParaBR(v.tabela.vigente_ate)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
