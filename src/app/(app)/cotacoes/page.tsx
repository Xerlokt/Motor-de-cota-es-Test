import type { Metadata } from "next";
import Link from "next/link";
import { formatBRL } from "@/domain/money";
import { container } from "@/infrastructure/container";
import { dataParaBR, hojeEmSaoPaulo } from "@/presentation/formatacao";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { enderecoDoSite, urlDaProposta } from "@/presentation/server/url";
import { CopiarLink } from "@/presentation/ui/copiar-link";

export const metadata: Metadata = { title: "Cotações" };
export const dynamic = "force-dynamic";

export default async function Cotacoes() {
  const ator = await exigirAtorNaPagina();
  const [linhas, site] = await Promise.all([container().painel.cotacoes(ator), enderecoDoSite()]);

  return (
    <>
      <div className="cabeca">
        <div><h1>Cotações</h1><p className="suave">{ator.papel === "admin" ? "Histórico de todas as cotações." : "Histórico das suas cotações."} Cada uma é um retrato que não muda mais.</p></div>
      </div>
      <div className="cartao">
        {linhas.length === 0 ? <p className="suave">Nenhuma cotação ainda. Abra uma negociação e clique em “Gerar cotação”.</p> : (
          <div className="tabela-rolagem"><table>
            <thead><tr><th>Nº</th><th>Gerada em</th><th>Cliente</th><th>Veículo</th><th>Plano escolhido</th><th>Validade</th>{ator.papel === "admin" ? <th>Vendedor</th> : null}<th>Proposta</th></tr></thead>
            <tbody>{linhas.map(({ cotacao: q, cliente_nome, negociacao_numero, escolhido, vencida }) => {
              const url = urlDaProposta(site, q.token);
              return (
                <tr key={q.id}>
                  <td>{q.numero}</td>
                  <td>{dataParaBR(hojeEmSaoPaulo(new Date(q.criada_em)))}</td>
                  <td>{q.negociacao_id ? <Link href={`/negociacoes/${q.negociacao_id}`}>{cliente_nome ?? "Negociação"}</Link> : "—"}{negociacao_numero ? <div className="suave">negociação nº {negociacao_numero}</div> : null}</td>
                  <td>{q.veiculo.marca} {q.veiculo.modelo}{q.veiculo.ano_modelo ? ` · ${q.veiculo.ano_modelo}` : ""}</td>
                  <td>{q.resultado.status === "fora_da_tabela" ? <span className="etiqueta ambar">fora da tabela</span>
                    : escolhido ? `${escolhido.nome} · ${formatBRL(escolhido.mensalidade_final_centavos)}/mês` : <span className="suave">nenhum escolhido</span>}</td>
                  <td>{vencida ? <span className="etiqueta cinza">vencida em {dataParaBR(q.resultado.valida_ate)}</span> : <>até {dataParaBR(q.resultado.valida_ate)}</>}</td>
                  {ator.papel === "admin" ? <td>{q.usuario_nome}</td> : null}
                  <td className="acoes"><div className="acoes-linha">
                    <a className="botao sec mini" href={url} target="_blank" rel="noopener noreferrer">Abrir proposta</a>
                    <CopiarLink url={url} />
                  </div></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
