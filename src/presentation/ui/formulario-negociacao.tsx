"use client";
import { useActionState, useEffect, useState } from "react";
import { centavosParaReais } from "@/presentation/formatacao";

type Opcao = { codigo: string; nome: string };
type Estado = { erro?: string };

async function consultar(params: Record<string, string>): Promise<{ itens?: Opcao[]; valor?: { marca: string; modelo: string; ano_modelo: number; valor_centavos: number; mes_referencia: string }; erro?: string }> {
  try {
    const r = await fetch(`/api/fipe?${new URLSearchParams(params)}`);
    return await r.json();
  } catch { return { erro: "Sem conexão com a consulta FIPE. Digite os dados à mão." }; }
}

export function FormularioNegociacao({ ufs, action }: { ufs: string[]; action: (e: Estado, fd: FormData) => Promise<Estado> }) {
  const [estado, enviar, pendente] = useActionState(action, {});
  const [tipo, setTipo] = useState("carro");
  const [marca, setMarca] = useState(""); const [modelo, setModelo] = useState(""); const [ano, setAno] = useState("");
  const [marcas, setMarcas] = useState<Opcao[]>([]); const [modelos, setModelos] = useState<Opcao[]>([]); const [anos, setAnos] = useState<Opcao[]>([]);
  const [filtro, setFiltro] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [veic, setVeic] = useState({ marca: "", modelo: "", ano: "", valor: "" });
  const [mes, setMes] = useState("");

  useEffect(() => {
    let vivo = true;
    setMarca(""); setModelo(""); setAno(""); setModelos([]); setAnos([]); setMarcas([]); setAviso(null); setOcupado(true);
    consultar({ tipo }).then((r) => { if (!vivo) return; setOcupado(false); r.itens ? setMarcas(r.itens) : setAviso(r.erro ?? null); });
    return () => { vivo = false; };
  }, [tipo]);

  const escolherMarca = async (codigo: string) => {
    setMarca(codigo); setModelo(""); setAno(""); setModelos([]); setAnos([]); setFiltro(""); setAviso(null);
    if (!codigo) return;
    const nome = marcas.find((m) => m.codigo === codigo)?.nome ?? "";
    setVeic((v) => ({ ...v, marca: nome })); setOcupado(true);
    const r = await consultar({ tipo, marca: codigo }); setOcupado(false);
    r.itens ? setModelos(r.itens) : setAviso(r.erro ?? null);
  };
  const escolherModelo = async (codigo: string) => {
    setModelo(codigo); setAno(""); setAnos([]); setAviso(null);
    if (!codigo) return;
    setVeic((v) => ({ ...v, modelo: modelos.find((m) => m.codigo === codigo)?.nome ?? "" })); setOcupado(true);
    const r = await consultar({ tipo, marca, modelo: codigo }); setOcupado(false);
    r.itens ? setAnos(r.itens) : setAviso(r.erro ?? null);
  };
  const escolherAno = async (codigo: string) => {
    setAno(codigo); setAviso(null);
    if (!codigo) return;
    setOcupado(true);
    const r = await consultar({ tipo, marca, modelo, ano: codigo }); setOcupado(false);
    if (r.valor) {
      setVeic({ marca: r.valor.marca, modelo: r.valor.modelo, ano: String(r.valor.ano_modelo), valor: centavosParaReais(r.valor.valor_centavos) });
      setMes(r.valor.mes_referencia);
    } else setAviso(r.erro ?? "Não foi possível ler o valor. Digite à mão.");
  };

  const visiveis = modelos.filter((m) => !filtro || m.nome.toLowerCase().includes(filtro.toLowerCase())).slice(0, 400);

  return (
    <form action={enviar}>
      {estado.erro ? <div className="aviso erro" role="alert">{estado.erro}</div> : null}

      <div className="cartao">
        <h2>Cliente</h2>
        <div className="linha">
          <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" required maxLength={200} autoComplete="off" /></div>
          <div className="campo"><label htmlFor="celular">Celular (com DDD)</label><input id="celular" name="celular" type="tel" inputMode="tel" required placeholder="(11) 99999-0000" /></div>
          <div className="campo"><label htmlFor="email">E-mail (opcional)</label><input id="email" name="email" type="email" maxLength={254} /></div>
        </div>
      </div>

      <div className="cartao">
        <h2>Veículo</h2>
        <div className="linha">
          <div className="campo"><label htmlFor="tipo">Tipo</label>
            <select id="tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="carro">Carro</option><option value="moto">Moto</option><option value="caminhao">Caminhão</option></select></div>
          <div className="campo"><label htmlFor="placa">Placa (opcional)</label><input id="placa" name="placa" type="text" maxLength={7} placeholder="ABC1D23" style={{ textTransform: "uppercase" }} /></div>
          <div className="campo"><label htmlFor="uf">Estado onde circula</label>
            <select id="uf" name="uf" required defaultValue=""><option value="" disabled>Escolha…</option>{ufs.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
        </div>

        <div className="bloco">
          <h3>Buscar na tabela FIPE {ocupado ? <span className="suave">· consultando…</span> : null}</h3>
          <div className="linha">
            <div className="campo"><label htmlFor="f-marca">Marca</label>
              <select id="f-marca" value={marca} onChange={(e) => escolherMarca(e.target.value)}><option value="">Escolha…</option>{marcas.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></div>
            <div className="campo"><label htmlFor="f-filtro">Filtrar modelos</label>
              <input id="f-filtro" type="text" value={filtro} onChange={(e) => setFiltro(e.target.value)} disabled={!modelos.length} placeholder="ex.: Creta" /></div>
            <div className="campo"><label htmlFor="f-modelo">Modelo {modelos.length > visiveis.length ? `(mostrando ${visiveis.length} de ${modelos.length}: filtre)` : ""}</label>
              <select id="f-modelo" value={modelo} onChange={(e) => escolherModelo(e.target.value)} disabled={!modelos.length}><option value="">Escolha…</option>{visiveis.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></div>
            <div className="campo"><label htmlFor="f-ano">Ano</label>
              <select id="f-ano" value={ano} onChange={(e) => escolherAno(e.target.value)} disabled={!anos.length}><option value="">Escolha…</option>{anos.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></div>
          </div>
          {aviso ? <div className="aviso erro" role="status">{aviso} Os campos abaixo continuam livres para digitar.</div> : <p className="suave">Ou digite os dados à mão nos campos abaixo{mes ? ` · referência FIPE: ${mes}` : ""}.</p>}
        </div>

        <div className="linha">
          <div className="campo"><label htmlFor="marca">Marca (como na FIPE)</label><input id="marca" name="marca" type="text" required maxLength={200} value={veic.marca} onChange={(e) => setVeic({ ...veic, marca: e.target.value })} /></div>
          <div className="campo"><label htmlFor="modelo">Modelo (como na FIPE)</label><input id="modelo" name="modelo" type="text" required maxLength={200} value={veic.modelo} onChange={(e) => setVeic({ ...veic, modelo: e.target.value })} /></div>
          <div className="campo"><label htmlFor="ano_modelo">Ano do modelo</label><input id="ano_modelo" name="ano_modelo" type="number" required min={1900} max={2100} value={veic.ano} onChange={(e) => setVeic({ ...veic, ano: e.target.value })} /></div>
          <div className="campo"><label htmlFor="valor_fipe">Valor FIPE (R$)</label><input id="valor_fipe" name="valor_fipe" type="text" inputMode="decimal" required placeholder="77.829,00" value={veic.valor} onChange={(e) => setVeic({ ...veic, valor: e.target.value })} /></div>
        </div>
      </div>

      <button type="submit" className="botao" disabled={pendente}>{pendente ? "Criando…" : "Criar negociação e cotar"}</button>
    </form>
  );
}
