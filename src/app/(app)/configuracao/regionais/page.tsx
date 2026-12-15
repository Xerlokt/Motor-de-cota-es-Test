import Link from "next/link";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirRegional, salvarRegional } from "./actions";

export const dynamic = "force-dynamic";

export default async function Regionais({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { regionais } = await container().configurar.listar(ator);
  const editando = typeof sp.editar === "string" ? regionais.find((r) => r.id === sp.editar) : undefined;

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <h2>Regionais</h2>
        <p className="suave">Cada estado pertence a uma regional só. É o estado onde o veículo circula que define a regional da cotação.</p>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Regional</th><th>Estados</th><th /></tr></thead>
            <tbody>
              {regionais.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.nome}</strong><div className="suave">{r.id}</div></td>
                  <td>{r.ufs.length ? r.ufs.map((u) => <span className="etiqueta" key={u}>{u}</span>) : <span className="suave">nenhum</span>}</td>
                  <td className="acoes">
                    <div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                      <Link className="botao sec mini" href={`/configuracao/regionais?editar=${encodeURIComponent(r.id)}`}>Editar</Link>
                      <BotaoExcluir action={excluirRegional} id={r.id} confirmacao={`Excluir a regional ${r.nome}?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>{editando ? `Editar ${editando.nome}` : "Nova regional"}</h2>
        <form action={salvarRegional} key={editando?.id ?? "nova"}>
          {editando ? <input type="hidden" name="id" value={editando.id} /> : null}
          <div className="linha">
            <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" required maxLength={200} defaultValue={editando?.nome} /></div>
            <div className="campo"><label htmlFor="ufs">Estados (siglas separadas por espaço ou vírgula)</label><textarea id="ufs" name="ufs" defaultValue={editando?.ufs.join(" ")} placeholder="SP RJ MG ES" /></div>
          </div>
          <div className="acoes-linha">
            <button className="botao" type="submit">{editando ? "Salvar alterações" : "Criar regional"}</button>
            {editando ? <Link className="botao sec" href="/configuracao/regionais">Cancelar</Link> : null}
          </div>
        </form>
      </div>
    </>
  );
}
