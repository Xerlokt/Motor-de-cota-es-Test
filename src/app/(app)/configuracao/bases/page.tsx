import Link from "next/link";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirBase, salvarBase } from "./actions";

export const dynamic = "force-dynamic";

export default async function Bases({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { bases, regionais } = await container().configurar.listar(ator);
  const nomeDe = new Map(regionais.map((r) => [r.id, r.nome]));
  const editando = typeof sp.editar === "string" ? bases.find((b) => b.id === sp.editar) : undefined;

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <h2>Bases</h2>
        <p className="suave">Base é a equipe de vendas. Ela só cota nas regionais que atende.</p>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Base</th><th>Público</th><th>Regionais que atende</th><th /></tr></thead>
            <tbody>
              {bases.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.nome}</strong><div className="suave">{b.id}</div></td>
                  <td>{b.publico ? <span className="etiqueta cinza">{b.publico}</span> : "—"}</td>
                  <td>{b.regionais.map((r) => <span className="etiqueta" key={r}>{nomeDe.get(r) ?? r}</span>)}</td>
                  <td className="acoes">
                    <div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                      <Link className="botao sec mini" href={`/configuracao/bases?editar=${encodeURIComponent(b.id)}`}>Editar</Link>
                      <BotaoExcluir action={excluirBase} id={b.id} confirmacao={`Excluir a base ${b.nome}?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>{editando ? `Editar ${editando.nome}` : "Nova base"}</h2>
        <form action={salvarBase} key={editando?.id ?? "nova"}>
          {editando ? <input type="hidden" name="id" value={editando.id} /> : null}
          <div className="linha">
            <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" required maxLength={200} defaultValue={editando?.nome} /></div>
            <div className="campo">
              <label htmlFor="publico">Público</label>
              <select id="publico" name="publico" defaultValue={editando?.publico ?? ""}>
                <option value="">Não informado</option><option value="interno">Interno</option><option value="externo">Externo</option>
              </select>
            </div>
          </div>
          <div className="campo">
            <label>Regionais que a base atende</label>
            <div className="marcas">
              {regionais.map((r) => (
                <label key={r.id}><input type="checkbox" name="regionais" value={r.id} defaultChecked={editando?.regionais.includes(r.id)} />{r.nome}</label>
              ))}
            </div>
          </div>
          <div className="acoes-linha">
            <button className="botao" type="submit">{editando ? "Salvar alterações" : "Criar base"}</button>
            {editando ? <Link className="botao sec" href="/configuracao/bases">Cancelar</Link> : null}
          </div>
        </form>
      </div>
    </>
  );
}
