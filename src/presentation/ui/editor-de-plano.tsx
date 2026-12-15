"use client";
import { useActionState, useMemo, useState } from "react";
import { centavosParaReais, reaisParaCentavos } from "@/presentation/formatacao";

type Opcao = { id: string; nome: string };
type Servico = { servico: string; detalhe: string };
type Adicional = { adicional: string; preco: string };
type Composicao = { servicos: Servico[]; adicionais: Adicional[] };

export interface PlanoInicial {
  id: string; nome: string; descricao: string; tipo_veiculo: string; ordem: number; regionais: string[];
  composicao: Record<string, { servicos: { servico: string; detalhe?: string }[]; adicionais: { adicional: string; preco_centavos: number }[] }>;
}

export function EditorDePlano({ inicial, regionais, servicos, adicionais, tipos, action, cancelar }: {
  inicial: PlanoInicial; regionais: Opcao[]; servicos: Opcao[]; adicionais: Opcao[]; tipos: string[];
  action: (estado: { erro?: string }, fd: FormData) => Promise<{ erro?: string }>; cancelar: string;
}) {
  const [estado, enviar, pendente] = useActionState(action, {});
  const [nome, setNome] = useState(inicial.nome);
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [tipo, setTipo] = useState(inicial.tipo_veiculo);
  const [ordem, setOrdem] = useState(String(inicial.ordem));
  const [ativas, setAtivas] = useState<string[]>(inicial.regionais);
  const [comp, setComp] = useState<Record<string, Composicao>>(() => Object.fromEntries(
    Object.entries(inicial.composicao).map(([r, c]) => [r, {
      servicos: c.servicos.map((s) => ({ servico: s.servico, detalhe: s.detalhe ?? "" })),
      adicionais: c.adicionais.map((a) => ({ adicional: a.adicional, preco: centavosParaReais(a.preco_centavos) })),
    }]),
  ));

  const vazia = (): Composicao => ({ servicos: [], adicionais: [] });
  const nomeRegional = (id: string) => regionais.find((r) => r.id === id)?.nome ?? id;
  const mudar = (r: string, fn: (c: Composicao) => Composicao) => setComp((x) => ({ ...x, [r]: fn(x[r] ?? vazia()) }));

  const alternarRegional = (r: string, marcada: boolean) => {
    setAtivas((a) => (marcada ? [...a, r] : a.filter((x) => x !== r)));
    if (marcada) setComp((x) => ({ ...x, [r]: x[r] ?? vazia() }));
  };

  const json = useMemo(() => JSON.stringify({
    id: inicial.id, nome, descricao, tipo_veiculo: tipo, ordem: Number(ordem), regionais: ativas,
    composicao: Object.fromEntries(ativas.map((r) => {
      const c = comp[r] ?? vazia();
      return [r, {
        servicos: c.servicos.filter((s) => s.servico).map((s) => ({ servico: s.servico, ...(s.detalhe.trim() ? { detalhe: s.detalhe.trim() } : {}) })),
        adicionais: c.adicionais.filter((a) => a.adicional).map((a) => ({ adicional: a.adicional, preco_centavos: reaisParaCentavos(a.preco) })),
      }];
    })),
  }), [inicial.id, nome, descricao, tipo, ordem, ativas, comp]);

  const mover = (lista: Servico[], i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= lista.length) return lista;
    const copia = [...lista]; [copia[i], copia[j]] = [copia[j]!, copia[i]!]; return copia;
  };

  return (
    <form action={enviar}>
      {estado.erro ? <div className="aviso erro" role="alert">{estado.erro}</div> : null}
      <input type="hidden" name="plano" value={json} />
      <div className="cartao">
        <div className="linha">
          <div className="campo"><label htmlFor="p-nome">Nome do plano</label><input id="p-nome" type="text" required maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
          <div className="campo"><label htmlFor="p-tipo">Tipo de veículo</label>
            <select id="p-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>{tipos.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>
          <div className="campo"><label htmlFor="p-ordem">Ordem na proposta</label><input id="p-ordem" type="number" step={1} required value={ordem} onChange={(e) => setOrdem(e.target.value)} /></div>
        </div>
        <div className="campo"><label htmlFor="p-desc">Descrição (frase curta na proposta)</label><input id="p-desc" type="text" maxLength={200} value={descricao} onChange={(e) => setDescricao(e.target.value)} /></div>
        <div className="campo"><label>Regionais em que o plano é vendido</label>
          <div className="marcas">{regionais.map((r) => (
            <label key={r.id}><input type="checkbox" checked={ativas.includes(r.id)} onChange={(e) => alternarRegional(r.id, e.target.checked)} />{r.nome}</label>
          ))}</div></div>
      </div>

      {ativas.length === 0 ? <div className="aviso erro">Marque ao menos uma regional para montar a composição.</div> : null}

      {ativas.map((r) => {
        const c = comp[r] ?? vazia();
        const outras = ativas.filter((x) => x !== r);
        return (
          <div className="cartao" key={r}>
            <h2>Composição em {nomeRegional(r)}</h2>
            <p className="suave">A composição muda por regional: é o que o cliente vê na proposta e quais adicionais ele pode contratar.</p>

            <div className="bloco">
              <h3>Serviços incluídos ({c.servicos.length})</h3>
              {c.servicos.map((s, i) => (
                <div className="item-linha" key={i} style={{ gridTemplateColumns: "2fr 2fr auto" }}>
                  <div><label>Serviço</label>
                    <select value={s.servico} onChange={(e) => mudar(r, (x) => ({ ...x, servicos: x.servicos.map((y, k) => (k === i ? { ...y, servico: e.target.value } : y)) }))}>
                      <option value="">Escolha…</option>{servicos.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></div>
                  <div><label>Detalhe (opcional)</label>
                    <input type="text" maxLength={200} value={s.detalhe} placeholder="ex.: 500km de ida e 500km de volta" onChange={(e) => mudar(r, (x) => ({ ...x, servicos: x.servicos.map((y, k) => (k === i ? { ...y, detalhe: e.target.value } : y)) }))} /></div>
                  <div className="acoes-linha">
                    <button type="button" className="botao sec mini" aria-label="Subir" onClick={() => mudar(r, (x) => ({ ...x, servicos: mover(x.servicos, i, -1) }))}>↑</button>
                    <button type="button" className="botao sec mini" aria-label="Descer" onClick={() => mudar(r, (x) => ({ ...x, servicos: mover(x.servicos, i, 1) }))}>↓</button>
                    <button type="button" className="botao perigo mini" onClick={() => mudar(r, (x) => ({ ...x, servicos: x.servicos.filter((_, k) => k !== i) }))}>Remover</button>
                  </div>
                </div>
              ))}
              <button type="button" className="botao sec mini" onClick={() => mudar(r, (x) => ({ ...x, servicos: [...x.servicos, { servico: "", detalhe: "" }] }))}>+ Adicionar serviço</button>
            </div>

            <div className="bloco">
              <h3>Adicionais oferecidos ({c.adicionais.length})</h3>
              {c.adicionais.map((a, i) => (
                <div className="item-linha" key={i}>
                  <div><label>Adicional</label>
                    <select value={a.adicional} onChange={(e) => mudar(r, (x) => ({ ...x, adicionais: x.adicionais.map((y, k) => (k === i ? { ...y, adicional: e.target.value } : y)) }))}>
                      <option value="">Escolha…</option>{adicionais.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></div>
                  <div><label>Preço neste plano (R$)</label>
                    <input type="text" inputMode="decimal" value={a.preco} onChange={(e) => mudar(r, (x) => ({ ...x, adicionais: x.adicionais.map((y, k) => (k === i ? { ...y, preco: e.target.value } : y)) }))} /></div>
                  <button type="button" className="botao perigo mini" onClick={() => mudar(r, (x) => ({ ...x, adicionais: x.adicionais.filter((_, k) => k !== i) }))}>Remover</button>
                </div>
              ))}
              <button type="button" className="botao sec mini" onClick={() => mudar(r, (x) => ({ ...x, adicionais: [...x.adicionais, { adicional: "", preco: "0,00" }] }))}>+ Adicionar adicional</button>
            </div>

            {outras.length ? (
              <CopiarDe regionais={outras.map((id) => ({ id, nome: nomeRegional(id) }))} onCopiar={(de) => setComp((x) => ({ ...x, [r]: structuredClone(x[de] ?? vazia()) }))} />
            ) : null}
          </div>
        );
      })}

      <div className="rodape-fixo">
        <button type="submit" className="botao" disabled={pendente}>Salvar plano</button>
        <a className="botao sec" href={cancelar}>Cancelar</a>
      </div>
    </form>
  );
}

function CopiarDe({ regionais, onCopiar }: { regionais: Opcao[]; onCopiar: (de: string) => void }) {
  const [de, setDe] = useState(regionais[0]!.id);
  return (
    <div className="acoes-linha">
      <select value={de} onChange={(e) => setDe(e.target.value)} style={{ maxWidth: 220 }} aria-label="Copiar composição de">{regionais.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>
      <button type="button" className="botao sec mini" onClick={() => { if (window.confirm("Substituir a composição desta regional pela da regional escolhida?")) onCopiar(de); }}>Copiar composição de outra regional</button>
    </div>
  );
}
