import Link from "next/link";
import { redirect } from "next/navigation";
import { AcessoNegadoError, ConfigInvalidaError } from "@/application/errors";
import { formatBRL } from "@/domain/money";
import { ETAPAS } from "@/domain/negociacao";
import { container } from "@/infrastructure/container";
import { bpsParaPercentual, centavosParaReais, dataParaBR } from "@/presentation/formatacao";
import { lerAjustes } from "@/presentation/formularios";
import { comAviso } from "@/presentation/server/acoes";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { enderecoDoSite, urlDaProposta } from "@/presentation/server/url";
import { linkWhatsApp } from "@/presentation/whatsapp";
import { Aviso } from "@/presentation/ui/aviso";
import { CopiarLink } from "@/presentation/ui/copiar-link";
import { FormularioDoCotador } from "@/presentation/ui/formulario-do-cotador";
import { gerarCotacao, moverEtapa } from "../actions";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;

export default async function Cotador({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const ator = await exigirAtorNaPagina();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = container();

  const negociacao = await c.negociacoes.obter(ator, id).catch((e) => {
    if (e instanceof ConfigInvalidaError || e instanceof AcessoNegadoError) redirect(comAviso("/negociacoes", "erro", e.message));
    throw e;
  });
  const catalogo = await c.catalogoParaCotar.carregar();

  const regional = catalogo.regionais.find((r) => r.ufs.includes(negociacao.veiculo.uf));
  const bases = regional ? catalogo.bases.filter((b) => b.regionais.includes(regional.id)) : catalogo.bases;

  const consulta = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) if (!["ok", "erro", "negociacao"].includes(k)) consulta.append(k, x);
  if (!consulta.get("base") && bases[0]) consulta.set("base", bases[0].id);
  const ajustes = lerAjustes(consulta);

  const previa = await c.cotar.previa(ator, id, ajustes);
  const cotacoes = await c.cotar.cotacoesDaNegociacao(ator, id);
  const site = await enderecoDoSite();
  const v = negociacao.veiculo;
  const etapa = ETAPAS.find((e) => e.id === negociacao.etapa)!;

  return (
    <>
      <div className="cabeca">
        <div>
          <p className="suave"><Link href="/negociacoes">← Negociações</Link></p>
          <h1>{negociacao.cliente.nome}</h1>
          <p className="suave">{negociacao.cliente.celular}{negociacao.cliente.email ? ` · ${negociacao.cliente.email}` : ""} · negociação nº {negociacao.numero}</p>
        </div>
        <span className="etiqueta ambar">{etapa.nome}</span>
      </div>
      <Aviso erro={sp.erro} ok={sp.ok} />

      <div className="cartao">
        <h2>Veículo</h2>
        <p>{v.marca} {v.modelo} · {v.ano_modelo} · {v.tipo}{v.placa ? ` · ${v.placa}` : ""} · circula em {v.uf}</p>
        <p><strong>FIPE {formatBRL(v.valor_fipe_centavos)}</strong>{regional ? <span className="suave"> · regional {regional.nome}</span> : null}</p>
      </div>

      <FormularioDoCotador>
        <input type="hidden" name="negociacao" value={id} />
        <div className="cartao">
          <div className="linha">
            <div className="campo">
              <label htmlFor="base">Base de quem está cotando</label>
              <select id="base" name="base" defaultValue={ajustes.base}>{bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}</select>
            </div>
            <div className="campo">
              <label htmlFor="cupom">Cupom de desconto (só na mensalidade)</label>
              <select id="cupom" name="cupom" defaultValue={ajustes.cupom_pct ? String(ajustes.cupom_pct) : ""}>
                <option value="">Sem cupom</option><option value="5">5%</option><option value="10">10%</option><option value="15">15%</option>
              </select>
            </div>
          </div>
        </div>

        {previa.status === "erro" ? <div className="aviso erro" role="alert">{previa.message}</div> : null}

        {previa.status === "fora_da_tabela" ? (
          <div className="cartao">
            <h2>Fora da tabela</h2>
            <div className="aviso erro" role="status">{previa.mensagem}</div>
            <p className="suave">Dá para gerar a cotação mesmo assim: ela fica gravada, sem planos, com esse motivo.</p>
          </div>
        ) : null}

        {previa.status === "ok" ? (
          <>
            <p className="suave">Participação: {previa.participacao.tipo === "percentual" ? `${bpsParaPercentual(previa.participacao.bps ?? 0)}% da FIPE = ` : ""}{formatBRL(previa.participacao.valor_centavos)}
              {previa.cobra_rastreador ? " · esta faixa exige rastreador" : ""} · válida até {dataParaBR(previa.valida_ate)}</p>
            <div className="grade">
              {previa.planos.map((p) => (
                <div className="cartao" key={p.plano} style={p.selecionado ? { borderColor: "var(--azul)", boxShadow: "0 0 0 2px var(--azul)" } : undefined}>
                  <label style={{ display: "flex", gap: ".5rem", alignItems: "center", fontSize: "1.1rem" }}>
                    <input type="radio" name="plano" value={p.plano} defaultChecked={p.selecionado} /> {p.nome}
                  </label>
                  <p className="suave">{p.descricao}</p>
                  {p.mensalidade_final_centavos !== p.mensalidade_original_centavos ? <div className="suave"><s>{formatBRL(p.mensalidade_original_centavos)}</s></div> : null}
                  <div className="numero">{formatBRL(p.mensalidade_final_centavos)}<span className="suave" style={{ fontSize: ".9rem", fontWeight: 400 }}> /mês</span></div>
                  <div className="campo" style={{ marginTop: ".6rem" }}>
                    <label htmlFor={`adesao-${p.plano}`}>Adesão (tabela {formatBRL(p.adesao_original_centavos)})</label>
                    <input id={`adesao-${p.plano}`} type="text" inputMode="decimal" name={`adesao__${p.plano}`}
                      defaultValue={p.adesao_final_centavos !== p.adesao_original_centavos ? centavosParaReais(p.adesao_final_centavos) : ""} placeholder={centavosParaReais(p.adesao_original_centavos)} />
                  </div>
                  {p.adicionais_oferecidos.length ? (
                    <div className="campo"><label>Adicionais</label>
                      {p.adicionais_oferecidos.map((a) => (
                        <label key={a.id} style={{ fontWeight: 400, display: "flex", gap: ".4rem", alignItems: "center" }}>
                          <input type="checkbox" name={`ad__${p.plano}`} value={a.id} defaultChecked={p.adicionais_marcados.includes(a.id)} /> {a.nome} · {formatBRL(a.preco_centavos)}
                        </label>
                      ))}
                    </div>
                  ) : null}
                  <details><summary className="suave">{p.servicos.length} serviços incluídos</summary>
                    <ul style={{ paddingLeft: "1.1rem", margin: ".4rem 0" }}>{p.servicos.map((s, i) => <li key={i}>{s}</li>)}</ul></details>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <div className="rodape-fixo">
          <button type="submit" className="botao sec">Recalcular</button>
          {previa.status !== "erro" ? <button type="submit" formMethod="post" formAction={gerarCotacao} className="botao">Gerar cotação</button> : null}
        </div>
      </FormularioDoCotador>

      <div className="cartao">
        <h2>Cotações geradas ({cotacoes.length})</h2>
        {cotacoes.length === 0 ? <p className="suave">Nenhuma ainda. Ajuste e clique em “Gerar cotação”: ela vira um retrato que não muda mais.</p> : (
          <div className="tabela-rolagem"><table>
            <thead><tr><th>Nº</th><th>Gerada em</th><th>Resultado</th><th>Plano escolhido</th><th>Válida até</th><th>Proposta</th></tr></thead>
            <tbody>{cotacoes.map((q) => {
              const r = q.resultado;
              const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : undefined;
              const url = urlDaProposta(site, q.token);
              const zap = linkWhatsApp(negociacao.cliente.celular, `Olá, ${negociacao.cliente.nome.split(" ")[0]}! Segue a sua proposta de proteção veicular nº ${q.numero}: ${url}`);
              return (
                <tr key={q.id}>
                  <td>{q.numero}</td>
                  <td>{new Date(q.criada_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                  <td>{r.status === "ok" ? <span className="etiqueta verde">com preço</span> : <span className="etiqueta ambar">fora da tabela</span>}</td>
                  <td>{escolhido ? `${escolhido.nome} · ${formatBRL(escolhido.mensalidade_final_centavos)}/mês` : "—"}</td>
                  <td>{dataParaBR(r.valida_ate)}</td>
                  <td className="acoes"><div className="acoes-linha">
                    <a className="botao sec mini" href={url} target="_blank" rel="noopener noreferrer">Abrir proposta</a>
                    <CopiarLink url={url} />
                    {zap ? <a className="botao sec mini" href={zap} target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a> : null}
                  </div></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>

      <div className="cartao">
        <h2>Etapa do funil</h2>
        <form action={moverEtapa} className="acoes-linha">
          <input type="hidden" name="negociacao" value={id} />
          <select name="etapa" defaultValue={negociacao.etapa} aria-label="Etapa">{ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
          <input type="text" name="motivo" maxLength={300} placeholder="Motivo (se perdida)" aria-label="Motivo da perda" />
          <button type="submit" className="botao sec">Mover</button>
        </form>
      </div>
    </>
  );
}
