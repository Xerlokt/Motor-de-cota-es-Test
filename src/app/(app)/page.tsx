import Link from "next/link";
import { selectTabelaVigente } from "@/domain/services/tabela-vigente";
import { container } from "@/infrastructure/container";
import { dataParaBR, hojeEmSaoPaulo } from "@/presentation/formatacao";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { ETAPAS } from "@/domain/negociacao";
import { Aviso } from "@/presentation/ui/aviso";

export const dynamic = "force-dynamic";

export default async function Inicio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAtorNaPagina();
  const sp = await searchParams;
  const c = container();
  const [catalogo, resumo] = await Promise.all([c.catalogoParaCotar.carregar(), c.painel.resumo(ator)]);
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
          <p className="suave">Hoje é {dataParaBR(hoje)}. {ator.papel === "admin" ? "Resumo de toda a operação." : "Resumo das suas negociações."}</p>
        </div>
        {ator.papel === "admin" ? <Link className="botao" href="/configuracao">Abrir a Configuração</Link> : null}
      </div>
      <Aviso erro={sp.erro} ok={sp.ok} />

      <div className="grade">
        <Link className="cartao resumo" href="/negociacoes"><div className="numero">{resumo.abertas}</div><div className="suave">negociações em aberto</div></Link>
        <Link className="cartao resumo" href="/cotacoes"><div className="numero">{resumo.cotacoes_hoje}</div><div className="suave">cotações geradas hoje</div></Link>
        <Link className="cartao resumo" href="/negociacoes"><div className="numero">{resumo.vendas_hoje}</div><div className="suave">vendas hoje · {resumo.vendas_mes} no mês</div></Link>
      </div>
      <div className="cartao">
        <h2>Funil</h2>
        <div className="acoes-linha">
          {ETAPAS.map((e) => <span key={e.id} className="etiqueta">{e.nome}: <strong>{resumo.por_etapa[e.id]}</strong></span>)}
        </div>
      </div>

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
