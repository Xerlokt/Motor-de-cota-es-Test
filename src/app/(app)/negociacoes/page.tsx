import type { Metadata } from "next";
import Link from "next/link";
import { formatBRL } from "@/domain/money";
import { ETAPAS } from "@/domain/negociacao";
import { container } from "@/infrastructure/container";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";

export const metadata: Metadata = { title: "Negociações" };
export const dynamic = "force-dynamic";

export default async function Negociacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAtorNaPagina();
  const sp = await searchParams;
  const lista = await container().negociacoes.listar(ator);
  const nomeEtapa = new Map(ETAPAS.map((e) => [e.id, e.nome]));

  return (
    <>
      <div className="cabeca">
        <div><h1>Negociações</h1><p className="suave">{ator.papel === "admin" ? "Todas as negociações." : "Suas negociações."}</p></div>
        <Link className="botao" href="/negociacoes/nova">Nova negociação</Link>
      </div>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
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
      </div>
    </>
  );
}
