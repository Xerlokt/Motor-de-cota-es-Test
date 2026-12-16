import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatBRL } from "@/domain/money";
import { container } from "@/infrastructure/container";
import { bpsParaPercentual, dataParaBR, hojeEmSaoPaulo } from "@/presentation/formatacao";
import { MARCA } from "@/presentation/marca";
import { linkWhatsApp } from "@/presentation/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Proposta de proteção veicular",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PropostaPublica({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await container().proposta.execute(token);
  if (!p) notFound();

  const r = p.resultado;
  const v = p.veiculo;
  const zap = linkWhatsApp(p.vendedor.whatsapp, `Olá, ${p.vendedor.nome.split(" ")[0]}! Vi a proposta nº ${p.numero} (${v.marca} ${v.modelo}) e quero falar sobre ela.`);

  return (
    <main className="proposta">
      <header className="proposta-topo">
        <span className="marca"><i>R</i><span>{MARCA.nome}<small>{MARCA.assinatura}</small></span></span>
        <div className="proposta-num">Proposta nº {p.numero}<small>{dataParaBR(hojeEmSaoPaulo(new Date(p.criada_em)))}</small></div>
      </header>

      {p.vencida ? (
        <div className="aviso erro" role="status"><strong>Proposta vencida.</strong> Os valores valiam até {dataParaBR(r.valida_ate)}. Fale com {p.vendedor.nome} para uma proposta atualizada.</div>
      ) : (
        <div className="aviso ok" role="status">Valores válidos até <strong>{dataParaBR(r.valida_ate)}</strong>.</div>
      )}

      <section className="cartao">
        <h1>{p.cliente_nome ? `Olá, ${p.cliente_nome}!` : "Sua proposta"}</h1>
        <p>Preparamos esta proposta de proteção para o seu veículo:</p>
        <p><strong>{v.marca} {v.modelo}</strong> · {v.ano_modelo ?? "—"}{v.uf ? ` · ${v.uf}` : ""}<br /><span className="suave">Valor FIPE {formatBRL(v.valor_fipe_centavos)}</span></p>
      </section>

      {r.status === "fora_da_tabela" ? (
        <section className="cartao">
          <h2>Não conseguimos cotar este veículo</h2>
          <p>{r.mensagem}</p>
          <p className="suave">Fale com {p.vendedor.nome}: podemos avaliar outras opções.</p>
        </section>
      ) : (
        <>
          <section className="proposta-planos" aria-label="Planos">
            {r.planos.map((pl) => (
              <article key={pl.plano} className={`cartao plano${pl.selecionado ? " destaque" : ""}`}>
                {pl.selecionado ? <span className="etiqueta ambar">Plano escolhido</span> : null}
                <h2>{pl.nome}</h2>
                <p className="suave">{pl.descricao}</p>
                {pl.mensalidade_final_centavos !== pl.mensalidade_original_centavos ? (
                  <div className="suave">de <s>{formatBRL(pl.mensalidade_original_centavos)}</s>{pl.cupom_pct ? ` · cupom de ${pl.cupom_pct}%` : ""}</div>
                ) : null}
                <div className="numero">{formatBRL(pl.mensalidade_final_centavos)}<span className="suave"> /mês</span></div>
                <p>Adesão: {pl.adesao_final_centavos !== pl.adesao_original_centavos ? <><s className="suave">{formatBRL(pl.adesao_original_centavos)}</s> </> : null}<strong>{formatBRL(pl.adesao_final_centavos)}</strong></p>
                {pl.adicionais_detalhe.length ? (
                  <>
                    <h3>Adicionais incluídos</h3>
                    <ul>{pl.adicionais_detalhe.map((a) => <li key={a.id}>{a.nome} · {formatBRL(a.preco_centavos)}/mês</li>)}</ul>
                  </>
                ) : null}
                <h3>O que está incluído</h3>
                <ul>{pl.servicos.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </article>
            ))}
          </section>

          <section className="cartao">
            <h2>Condições</h2>
            <p>Participação em caso de sinistro: {r.participacao.tipo === "percentual" ? `${bpsParaPercentual(r.participacao.bps ?? 0)}% da FIPE = ` : ""}<strong>{formatBRL(r.participacao.valor_centavos)}</strong>.</p>
            {r.cobra_rastreador ? <p>Para este veículo, o rastreador é exigido.</p> : null}
          </section>
        </>
      )}

      <section className="cartao contato">
        <h2>Quer contratar ou tirar dúvidas?</h2>
        <p>Seu consultor: <strong>{p.vendedor.nome}</strong></p>
        {zap ? <a className="botao zap" href={zap} target="_blank" rel="noopener noreferrer">Falar com {p.vendedor.nome.split(" ")[0]} no WhatsApp</a>
          : <p className="suave">Responda a quem lhe enviou este link para seguir com a proposta.</p>}
      </section>

      <footer className="suave proposta-rodape">{MARCA.nome} · {MARCA.assinatura}. Proposta nº {p.numero}, sujeita à análise e às condições do plano.</footer>
    </main>
  );
}
