import type { Metadata } from "next";
import Link from "next/link";
import { formatBRL } from "@/domain/money";
import { ETAPAS } from "@/domain/negociacao";
import { container } from "@/infrastructure/container";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { moverEtapa } from "./actions";

export const metadata: Metadata = { title: "Negociações" };
export const dynamic = "force-dynamic";

function Mover({ id, etapa }: { id: string; etapa: string }) {
  return (
    <details>
      <summary>Mover</summary>
      <form action={moverEtapa}>
        <input type="hidden" name="negociacao" value={id} />
        <input type="hidden" name="volta" value="funil" />
        <select name="etapa" defaultValue={etapa} aria-label="Nova etapa">{ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <input type="text" name="motivo" maxLength={300} placeholder="Motivo (se perdida)" aria-label="Motivo da perda" />
        <button type="submit" className="botao sec mini">Mover</button>
      </form>
    </details>
  );
}

export default async function Negociacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAtorNaPagina();
  const sp = await searchParams;
  const lista = await container().negociacoes.listar(ator);
  const visaoLista = sp.visao === "lista";
  const nomeEtapa = new Map(ETAPAS.map((e) => [e.id, e.nome]));

  return (
    <>
      <div className="cabeca">
        <div><h1>Negociações</h1><p className="suave">{ator.papel === "admin" ? "Todas as negociações." : "Suas negociações."}</p></div>
        <div className="acoes-linha">
          <Link className={`botao ${visaoLista ? "sec" : ""}`} href="/negociacoes">Funil</Link>
          <Link className={`botao ${visaoLista ? "" : "sec"}`} href="/negociacoes?visao=lista">Lista</Link>
          <Link className="botao" href="/negociacoes/nova">Nova negociação</Link>
        </div>
      </div>
      <Aviso erro={sp.erro} ok={sp.ok} />
      {!visaoLista ? (
        <div className="funil">
          {ETAPAS.map((e) => {
            const doa = lista.filter((n) => n.etapa === e.id);
            return (
              <section key={e.id} className="coluna" aria-label={e.nome} data-etapa={e.id}>
                <h2>{e.nome} <span className="etiqueta cinza">{doa.length}</span></h2>
                {doa.map((n) => (
                  <article key={n.id} className="card-funil">
                    <strong><Link href={`/negociacoes/${n.id}`}>{n.cliente.nome}</Link></strong>
                    <div className="suave">nº {n.numero} · {n.veiculo.marca} {n.veiculo.modelo} · {n.veiculo.ano_modelo}</div>
                    <div>{formatBRL(n.veiculo.valor_fipe_centavos)}</div>
                    {ator.papel === "admin" ? <div className="suave">{n.vendedor_nome}</div> : null}
                    {n.etapa === "perdida" && n.motivo_perda ? <div className="suave">Motivo: {n.motivo_perda}</div> : null}
                    <Mover id={n.id} etapa={n.etapa} />
                  </article>
                ))}
                {doa.length === 0 ? <p className="suave">Nada aqui.</p> : null}
              </section>
            );
          })}
        </div>
      ) : null}
      {visaoLista ? <div className="cartao">
        {lista.length === 0 ? <p className="suave">Nenhuma negociação ainda. Clique em “Nova negociação” para começar.</p> : (
          <div className="tabela-rolagem"><table>
            <thead><tr><th>Nº</th><th>Cliente</th><th>Veículo</th><th>FIPE</th><th>Etapa</th>{ator.papel === "admin" ? <th>Vendedor</th> : null}<th /></tr></thead>
            <tbody>{lista.map((n) => (
              <tr key={n.id}>
                <td>{n.numero}</td>
                <td><strong>{n.cliente.nome}</strong><div className="suave">{n.cliente.celular}</div></td>
                <td>{n.veiculo.marca} {n.veiculo.modelo} · {n.veiculo.ano_modelo}</td>
                <td>{formatBRL(n.veiculo.valor_fipe_centavos)}</td>
                <td><span className="etiqueta">{nomeEtapa.get(n.etapa)}</span></td>
                {ator.papel === "admin" ? <td>{n.vendedor_nome}</td> : null}
                <td className="acoes"><Link className="botao sec mini" href={`/negociacoes/${n.id}`}>Abrir</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div> : null}
    </>
  );
}
