import Link from "next/link";
import { formatBRL } from "@/domain/money";
import { container } from "@/infrastructure/container";
import { centavosParaReais } from "@/presentation/formatacao";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirAdicional, salvarAdicional } from "./actions";

export const dynamic = "force-dynamic";

export default async function Adicionais({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { adicionais } = await container().configurar.listar(ator);
  const nomeDe = new Map(adicionais.map((a) => [a.id, a.nome]));
  const editando = typeof sp.editar === "string" ? adicionais.find((a) => a.id === sp.editar) : undefined;

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <h2>Adicionais</h2>
        <p className="suave">Serviço extra com preço próprio, que soma na mensalidade. Este é o preço de referência; cada plano define o preço que oferece em cada regional (aba Planos).</p>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Adicional</th><th>Preço</th><th>Não combina com</th><th /></tr></thead>
            <tbody>
              {adicionais.map((a) => (
                <tr key={a.id}>
                  <td>{a.nome}</td>
                  <td>{formatBRL(a.preco_centavos)}</td>
                  <td>{a.conflita_com.length ? a.conflita_com.map((c) => <span className="etiqueta ambar" key={c}>{nomeDe.get(c) ?? c}</span>) : "—"}</td>
                  <td className="acoes">
                    <div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                      <Link className="botao sec mini" href={`/configuracao/adicionais?editar=${encodeURIComponent(a.id)}`}>Editar</Link>
                      <BotaoExcluir action={excluirAdicional} id={a.id} confirmacao={`Excluir o adicional "${a.nome}"?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>{editando ? "Editar adicional" : "Novo adicional"}</h2>
        <form action={salvarAdicional} key={editando?.id ?? "novo"}>
          {editando ? <input type="hidden" name="id" value={editando.id} /> : null}
          <div className="linha">
            <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" required maxLength={200} defaultValue={editando?.nome} /></div>
            <div className="campo"><label htmlFor="preco">Preço (R$)</label><input id="preco" name="preco" type="text" inputMode="decimal" required defaultValue={editando ? centavosParaReais(editando.preco_centavos) : ""} placeholder="50,00" /></div>
          </div>
          <div className="campo">
            <label>Não pode ser contratado junto com</label>
            <div className="marcas">
              {adicionais.filter((a) => a.id !== editando?.id).map((a) => (
                <label key={a.id}><input type="checkbox" name="conflita_com" value={a.id} defaultChecked={editando?.conflita_com.includes(a.id)} />{a.nome}</label>
              ))}
            </div>
          </div>
          <div className="acoes-linha">
            <button className="botao" type="submit">{editando ? "Salvar alterações" : "Criar adicional"}</button>
            {editando ? <Link className="botao sec" href="/configuracao/adicionais">Cancelar</Link> : null}
          </div>
        </form>
      </div>
    </>
  );
}
