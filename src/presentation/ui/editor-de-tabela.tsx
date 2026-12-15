"use client";
import { useActionState, useMemo, useState } from "react";
import { centavosParaReais, reaisParaCentavos, bpsParaPercentual, percentualParaBps } from "@/presentation/formatacao";

type Opcao = { id: string; nome: string };
type FaixaLinha = { categoria: string; de: string; ate: string; adesao: string; partTipo: "fixa" | "percentual"; part: string; rastreador: boolean; mens: Record<string, string> };

export interface TabelaInicial {
  id: string; regional: string; nome: string; vigente_de: string; vigente_ate: string | null;
  adesao_padrao_centavos: number; lista_de_veiculos: string;
  faixas: { categoria: string; fipe_de_centavos: number; fipe_ate_centavos: number; adesao_centavos: number | null;
    participacao: { tipo: "fixa"; centavos: number } | { tipo: "percentual"; bps: number }; cobra_rastreador: boolean; mensalidades: Record<string, number> }[];
}

export function EditorDeTabela({ inicial, regionais, categorias, planos, listas, action, cancelar }: {
  inicial: TabelaInicial; regionais: Opcao[]; categorias: Opcao[]; planos: Opcao[]; listas: string[];
  action: (estado: { erro?: string }, fd: FormData) => Promise<{ erro?: string }>; cancelar: string;
}) {
  const [estado, enviar, pendente] = useActionState(action, {});
  const [nome, setNome] = useState(inicial.nome);
  const [regional, setRegional] = useState(inicial.regional || regionais[0]?.id || "");
  const [de, setDe] = useState(inicial.vigente_de);
  const [ate, setAte] = useState(inicial.vigente_ate ?? "");
  const [adesao, setAdesao] = useState(centavosParaReais(inicial.adesao_padrao_centavos));
  const [lista, setLista] = useState(inicial.lista_de_veiculos || listas[0] || "");
  const [faixas, setFaixas] = useState<FaixaLinha[]>(() => inicial.faixas.map((f) => ({
    categoria: f.categoria, de: centavosParaReais(f.fipe_de_centavos), ate: centavosParaReais(f.fipe_ate_centavos),
    adesao: f.adesao_centavos == null ? "" : centavosParaReais(f.adesao_centavos),
    partTipo: f.participacao.tipo, part: f.participacao.tipo === "fixa" ? centavosParaReais(f.participacao.centavos) : bpsParaPercentual(f.participacao.bps),
    rastreador: f.cobra_rastreador, mens: Object.fromEntries(planos.map((p) => [p.id, f.mensalidades[p.id] == null ? "" : centavosParaReais(f.mensalidades[p.id]!)])),
  })));
  const [filtro, setFiltro] = useState("");

  const alterar = (i: number, p: Partial<FaixaLinha>) => setFaixas((x) => x.map((f, k) => (k === i ? { ...f, ...p } : f)));

  const json = useMemo(() => JSON.stringify({
    id: inicial.id, nome, regional, vigente_de: de, vigente_ate: ate || null, lista_de_veiculos: lista,
    adesao_padrao_centavos: reaisParaCentavos(adesao),
    faixas: faixas.map((f) => ({
      categoria: f.categoria, fipe_de_centavos: reaisParaCentavos(f.de), fipe_ate_centavos: reaisParaCentavos(f.ate),
      adesao_centavos: f.adesao.trim() === "" ? null : reaisParaCentavos(f.adesao),
      participacao: f.partTipo === "fixa" ? { tipo: "fixa", centavos: reaisParaCentavos(f.part) } : { tipo: "percentual", bps: percentualParaBps(f.part) },
      cobra_rastreador: f.rastreador,
      mensalidades: Object.fromEntries(Object.entries(f.mens).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, reaisParaCentavos(v)])),
    })),
  }), [inicial.id, nome, regional, de, ate, lista, adesao, faixas]);

  const visiveis = faixas.map((f, i) => ({ f, i })).filter(({ f }) => !filtro || f.categoria === filtro);

  return (
    <form action={enviar}>
      {estado.erro ? <div className="aviso erro" role="alert">{estado.erro}</div> : null}
      <input type="hidden" name="tabela" value={json} />
      <div className="cartao">
        <div className="linha">
          <div className="campo"><label htmlFor="t-nome">Nome</label><input id="t-nome" type="text" required maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
          <div className="campo"><label htmlFor="t-reg">Regional</label>
            <select id="t-reg" value={regional} onChange={(e) => setRegional(e.target.value)}>{regionais.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></div>
          <div className="campo"><label htmlFor="t-de">Vigente de</label><input id="t-de" type="date" required value={de} onChange={(e) => setDe(e.target.value)} /></div>
          <div className="campo"><label htmlFor="t-ate">Vigente até (vazio = sem fim)</label><input id="t-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></div>
          <div className="campo"><label htmlFor="t-ad">Adesão padrão (R$)</label><input id="t-ad" type="text" inputMode="decimal" value={adesao} onChange={(e) => setAdesao(e.target.value)} /></div>
          <div className="campo"><label htmlFor="t-lista">Lista de veículos</label>
            <select id="t-lista" value={lista} onChange={(e) => setLista(e.target.value)}>{listas.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
        </div>
      </div>

      <div className="cartao">
        <div className="cabeca" style={{ marginBottom: ".5rem" }}>
          <div><h2>Faixas de preço ({faixas.length})</h2><p className="suave">O teto de cada categoria é o maior valor FIPE das suas faixas (calculado sozinho). Faixas da mesma categoria não podem se sobrepor.</p></div>
          <div className="acoes-linha">
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
            <button type="button" className="botao sec" onClick={() => setFaixas((x) => [...x, { categoria: filtro || categorias[0]?.id || "", de: "0,00", ate: "0,00", adesao: "", partTipo: "percentual", part: "0", rastreador: false, mens: Object.fromEntries(planos.map((p) => [p.id, ""])) }])}>+ Nova faixa</button>
          </div>
        </div>
        <div className="tabela-rolagem">
          <table className="editor-faixas">
            <thead><tr><th>Categoria</th><th>FIPE de (R$)</th><th>FIPE até (R$)</th><th>Adesão (R$)</th><th>Participação</th><th>Rastreador</th>{planos.map((p) => <th key={p.id}>{p.nome} (R$)</th>)}<th /></tr></thead>
            <tbody>
              {visiveis.map(({ f, i }) => (
                <tr key={i}>
                  <td><select value={f.categoria} onChange={(e) => alterar(i, { categoria: e.target.value })}>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></td>
                  <td><input type="text" inputMode="decimal" value={f.de} onChange={(e) => alterar(i, { de: e.target.value })} aria-label="FIPE de" /></td>
                  <td><input type="text" inputMode="decimal" value={f.ate} onChange={(e) => alterar(i, { ate: e.target.value })} aria-label="FIPE até" /></td>
                  <td><input type="text" inputMode="decimal" value={f.adesao} placeholder="padrão" onChange={(e) => alterar(i, { adesao: e.target.value })} aria-label="Adesão" /></td>
                  <td><div className="acoes-linha" style={{ flexWrap: "nowrap" }}>
                    <select value={f.partTipo} onChange={(e) => alterar(i, { partTipo: e.target.value as "fixa" | "percentual", part: "0" })} style={{ minWidth: 70 }}><option value="percentual">%</option><option value="fixa">R$</option></select>
                    <input type="text" inputMode="decimal" value={f.part} onChange={(e) => alterar(i, { part: e.target.value })} aria-label="Participação" /></div></td>
                  <td><input type="checkbox" checked={f.rastreador} onChange={(e) => alterar(i, { rastreador: e.target.checked })} aria-label="Cobra rastreador" /></td>
                  {planos.map((p) => <td key={p.id}><input type="text" inputMode="decimal" value={f.mens[p.id] ?? ""} placeholder="—" onChange={(e) => alterar(i, { mens: { ...f.mens, [p.id]: e.target.value } })} aria-label={`Mensalidade ${p.nome}`} /></td>)}
                  <td><button type="button" className="botao perigo mini" onClick={() => setFaixas((x) => x.filter((_, k) => k !== i))}>Remover</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rodape-fixo">
        <button type="submit" className="botao" disabled={pendente}>Salvar tabela</button>
        <a className="botao sec" href={cancelar}>Cancelar</a>
      </div>
    </form>
  );
}
