import Link from "next/link";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirServico, salvarServico } from "./actions";

export const dynamic = "force-dynamic";

export default async function Servicos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { servicos, planos } = await container().configurar.listar(ator);
  const usos = new Map<string, number>();
  for (const p of planos) for (const c of Object.values(p.composicao)) for (const s of c.servicos) usos.set(s.servico, (usos.get(s.servico) ?? 0) + 1);
  const editando = typeof sp.editar === "string" ? servicos.find((s) => s.id === sp.editar) : undefined;

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <h2>Serviços</h2>
        <p className="suave">Os itens que os planos incluem (colisão, guincho, assistência…). Um serviço em uso não pode ser excluído.</p>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Serviço</th><th>Tipo</th><th>Usado em</th><th /></tr></thead>
            <tbody>
              {servicos.map((s) => (
                <tr key={s.id}>
                  <td>{s.nome}{s.descricao ? <div className="suave">{s.descricao}</div> : null}</td>
                  <td>{s.tipo ? <span className="etiqueta cinza">{s.tipo}</span> : "—"}</td>
                  <td>{usos.get(s.id) ?? 0} composições</td>
                  <td className="acoes">
                    <div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                      <Link className="botao sec mini" href={`/configuracao/servicos?editar=${encodeURIComponent(s.id)}`}>Editar</Link>
                      <BotaoExcluir action={excluirServico} id={s.id} confirmacao={`Excluir o serviço "${s.nome}"?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>{editando ? "Editar serviço" : "Novo serviço"}</h2>
        <form action={salvarServico} key={editando?.id ?? "novo"}>
          {editando ? <input type="hidden" name="id" value={editando.id} /> : null}
          <div className="campo"><label htmlFor="nome">Nome (como aparece na proposta)</label><input id="nome" name="nome" type="text" required maxLength={200} defaultValue={editando?.nome} /></div>
          <div className="linha">
            <div className="campo"><label htmlFor="tipo">Tipo</label><input id="tipo" name="tipo" type="text" maxLength={60} defaultValue={editando?.tipo} placeholder="cobertura, assistencia…" /></div>
            <div className="campo"><label htmlFor="descricao">Descrição</label><input id="descricao" name="descricao" type="text" maxLength={200} defaultValue={editando?.descricao} /></div>
          </div>
          <div className="acoes-linha">
            <button className="botao" type="submit">{editando ? "Salvar alterações" : "Criar serviço"}</button>
            {editando ? <Link className="botao sec" href="/configuracao/servicos">Cancelar</Link> : null}
          </div>
        </form>
      </div>
    </>
  );
}
