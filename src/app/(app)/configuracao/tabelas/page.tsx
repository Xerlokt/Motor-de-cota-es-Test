import Link from "next/link";
import { container } from "@/infrastructure/container";
import { dataParaBR } from "@/presentation/formatacao";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirTabela } from "./actions";

export const dynamic = "force-dynamic";

export default async function Tabelas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { tabelas, regionais } = await container().configurar.listar(ator);
  const nomeDe = new Map(regionais.map((r) => [r.id, r.nome]));
  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <div className="cabeca" style={{ marginBottom: ".5rem" }}>
          <div><h2>Tabelas de preços</h2><p className="suave">Cada regional tem tabelas com vigência. A cotação usa a tabela vigente na data da cotação.</p></div>
          <Link className="botao" href="/configuracao/tabelas/novo">Nova tabela</Link>
        </div>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Tabela</th><th>Regional</th><th>Vigência</th><th>Faixas</th><th /></tr></thead>
            <tbody>
              {[...tabelas].sort((a, b) => a.regional.localeCompare(b.regional) || b.vigente_de.localeCompare(a.vigente_de)).map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.nome}</strong></td>
                  <td>{nomeDe.get(t.regional) ?? t.regional}</td>
                  <td>{dataParaBR(t.vigente_de)} até {dataParaBR(t.vigente_ate)}</td>
                  <td>{t.faixas.length}</td>
                  <td className="acoes"><div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                    <Link className="botao sec mini" href={`/configuracao/tabelas/${t.id}`}>Editar</Link>
                    <BotaoExcluir action={excluirTabela} id={t.id} confirmacao={`Excluir a tabela ${t.nome}?`} />
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
