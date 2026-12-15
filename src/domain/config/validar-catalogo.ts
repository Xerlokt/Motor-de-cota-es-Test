import type { Catalogo, Faixa } from "../types";

export interface ProblemaDeConfig { campo: string; mensagem: string }

const ID = /^[a-z0-9][a-z0-9_-]*$/;
const UF = /^[A-Z]{2}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
export const UFS_DO_BRASIL = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);
/** Limites contra entradas absurdas (e contra o que o Postgres não aguenta). */
const MAX = { id: 80, texto: 200, ufs: 30, bases: 500, regionais: 50, servicos: 1000, adicionais: 200, planos: 50, tabelas: 500, faixas: 2000, itensDaComposicao: 200 };

const inteiroNaoNegativo = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
const textoOk = (v: unknown, max = MAX.texto): v is string => typeof v === "string" && v.length <= max && !v.includes("\u0000");
const dataReal = (d: string) => {
  if (!DATA.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};

/** Confere a integridade do catálogo inteiro. Lista vazia = válido. Nunca lança: estrutura quebrada vira problema. */
export function validarCatalogo(c: Catalogo): ProblemaDeConfig[] {
  try {
    return validar(c);
  } catch (e) {
    return [{ campo: "catalogo", mensagem: `Estrutura inválida: ${(e as Error).message}` }];
  }
}

function validar(c: Catalogo): ProblemaDeConfig[] {
  const p: ProblemaDeConfig[] = [];
  const erro = (campo: string, mensagem: string) => p.push({ campo, mensagem });
  const nome = (campo: string, valor: unknown, oQue: string) => {
    if (!textoOk(valor) || !valor.trim()) erro(campo, `Informe ${oQue} (até ${MAX.texto} caracteres, sem caracteres de controle)`);
  };
  const limite = (nome: string, itens: unknown[], max: number) => {
    if (!Array.isArray(itens)) throw new Error(`${nome} não é uma lista`);
    if (itens.length > max) erro(nome, `Muitos itens em ${nome} (máximo ${max})`);
  };

  const conjunto = <T extends { id: string }>(nomeLista: string, itens: T[], max: number) => {
    limite(nomeLista, itens, max);
    const vistos = new Set<string>();
    for (const i of itens) {
      if (typeof i.id !== "string" || i.id.length > MAX.id || !ID.test(i.id)) erro(`${nomeLista}.${String(i.id).slice(0, 40)}`, `Id inválido em ${nomeLista}: use letras minúsculas, números, - ou _ (até ${MAX.id})`);
      if (vistos.has(i.id)) erro(`${nomeLista}.${i.id}`, `Id duplicado em ${nomeLista}: ${i.id}`);
      vistos.add(i.id);
    }
    return vistos;
  };
  const regionais = conjunto("regionais", c.regionais, MAX.regionais);
  conjunto("bases", c.bases, MAX.bases);
  const servicos = conjunto("servicos", c.servicos, MAX.servicos);
  const adicionais = conjunto("adicionais", c.adicionais, MAX.adicionais);
  const planos = conjunto("planos", c.planos, MAX.planos);
  conjunto("tabelas", c.tabelas, MAX.tabelas);
  const categoriaPorId = new Map(c.categorias.map((x) => [x.id, x]));
  const planoPorId = new Map(c.planos.map((x) => [x.id, x]));
  const regionalPorId = new Set(regionais);

  // R1: cada estado pertence a uma regional só.
  const dono = new Map<string, string>();
  for (const r of c.regionais) {
    nome(`regionais.${r.id}.nome`, r.nome, "o nome da regional");
    limite(`regionais.${r.id}.ufs`, r.ufs, MAX.ufs);
    for (const uf of r.ufs) {
      if (!UF.test(uf)) erro(`regionais.${r.id}.ufs`, `Estado inválido: "${uf}" (use a sigla com 2 letras maiúsculas)`);
      else if (!UFS_DO_BRASIL.has(uf)) erro(`regionais.${r.id}.ufs`, `O estado ${uf} não existe no Brasil`);
      else if (dono.has(uf) && dono.get(uf) !== r.id) erro(`regionais.${r.id}.ufs`, `O estado ${uf} já pertence à regional ${dono.get(uf)}`);
      else if (dono.get(uf) === r.id) erro(`regionais.${r.id}.ufs`, `O estado ${uf} está repetido na regional`);
      else dono.set(uf, r.id);
    }
  }

  for (const b of c.bases) {
    nome(`bases.${b.id}.nome`, b.nome, "o nome da base");
    if (!Array.isArray(b.regionais) || b.regionais.length === 0 || b.regionais.some((r) => !regionalPorId.has(r))) {
      erro(`bases.${b.id}.regionais`, "A base precisa atender ao menos uma regional existente");
    }
  }

  for (const s of c.servicos) nome(`servicos.${s.id}.nome`, s.nome, "o nome do serviço");

  for (const a of c.adicionais) {
    nome(`adicionais.${a.id}.nome`, a.nome, "o nome do adicional");
    if (!inteiroNaoNegativo(a.preco_centavos)) erro(`adicionais.${a.id}.preco_centavos`, "Preço do adicional deve ser um valor em centavos, zero ou maior");
    if (!Array.isArray(a.conflita_com) || a.conflita_com.some((o) => o === a.id || !adicionais.has(o))) {
      erro(`adicionais.${a.id}.conflita_com`, "Conflito com adicional inexistente ou com ele mesmo");
    }
  }

  const ordens = new Map<number, string>();
  for (const pl of c.planos) {
    nome(`planos.${pl.id}.nome`, pl.nome, "o nome do plano");
    if (!Number.isInteger(pl.ordem)) erro(`planos.${pl.id}.ordem`, "A ordem do plano deve ser um número inteiro");
    else if (ordens.has(pl.ordem)) erro(`planos.${pl.id}.ordem`, `A ordem ${pl.ordem} já é usada pelo plano ${ordens.get(pl.ordem)}`);
    else ordens.set(pl.ordem, pl.id);
    if (!categoriaPorTipo(c, pl.tipo_veiculo)) erro(`planos.${pl.id}.tipo_veiculo`, "Não há categoria para o tipo de veículo do plano");
    if (!Array.isArray(pl.regionais) || pl.regionais.length === 0) erro(`planos.${pl.id}.regionais`, "O plano precisa atender ao menos uma regional");
    else if (pl.regionais.some((r) => !regionalPorId.has(r))) erro(`planos.${pl.id}.regionais`, "Regional inexistente no plano");
    for (const r of pl.regionais ?? []) {
      if (regionalPorId.has(r) && !pl.composicao?.[r]) erro(`planos.${pl.id}.composicao.${r}`, `O plano atende a regional ${r} mas não tem composição (serviços) nela`);
    }
    for (const [reg, comp] of Object.entries(pl.composicao)) {
      const base = `planos.${pl.id}.composicao.${reg}`;
      if (!regionalPorId.has(reg)) erro(base, `Composição de regional inexistente: ${reg}`);
      limite(`${base}.servicos`, comp.servicos, MAX.itensDaComposicao);
      limite(`${base}.adicionais`, comp.adicionais, MAX.itensDaComposicao);
      for (const s of comp.servicos) {
        if (!servicos.has(s.servico)) erro(`${base}.servicos`, `Serviço inexistente na composição: ${s.servico}`);
        if (s.detalhe !== undefined && !textoOk(s.detalhe)) erro(`${base}.servicos`, "Detalhe do serviço inválido");
      }
      const vistos = new Set<string>();
      for (const a of comp.adicionais) {
        if (!adicionais.has(a.adicional)) erro(`${base}.adicionais`, `Adicional inexistente na composição: ${a.adicional}`);
        if (vistos.has(a.adicional)) erro(`${base}.adicionais`, `Adicional repetido na composição: ${a.adicional}`);
        vistos.add(a.adicional);
        if (!inteiroNaoNegativo(a.preco_centavos)) erro(`${base}.adicionais`, "Preço do adicional deve ser zero ou maior");
      }
    }
  }

  const listas = new Set(Object.keys(c.listas_de_veiculos));
  for (const t of c.tabelas) {
    const campo = (x: string) => `tabelas.${t.id}.${x}`;
    nome(campo("nome"), t.nome, "o nome da tabela");
    if (!regionalPorId.has(t.regional)) erro(campo("regional"), "Regional inexistente");
    if (!dataReal(t.vigente_de)) erro(campo("vigente_de"), "Data de início inválida");
    if (t.vigente_ate && (!dataReal(t.vigente_ate) || t.vigente_ate < t.vigente_de)) {
      erro(campo("vigente_ate"), dataReal(t.vigente_ate) ? "O fim da vigência não pode ser antes do início" : "Data de fim inválida");
    }
    if (!listas.has(t.lista_de_veiculos)) erro(campo("lista_de_veiculos"), "Lista de veículos inexistente");
    if (!inteiroNaoNegativo(t.adesao_padrao_centavos)) erro(campo("adesao_padrao_centavos"), "Adesão padrão deve ser zero ou maior");
    limite(campo("faixas"), t.faixas, MAX.faixas);
    if (t.faixas.length === 0) erro(campo("faixas"), "A tabela precisa ter ao menos uma faixa de preço");

    const porCategoria = new Map<string, Faixa[]>();
    t.faixas.forEach((f, i) => {
      const fc = `tabelas.${t.id}.faixas[${i}]`;
      const categoria = categoriaPorId.get(f.categoria);
      if (!categoria) erro(fc, `Faixa com categoria inexistente: ${f.categoria}`);
      if (!inteiroNaoNegativo(f.fipe_de_centavos) || !inteiroNaoNegativo(f.fipe_ate_centavos) || f.fipe_de_centavos > f.fipe_ate_centavos) {
        erro(fc, "Faixa inválida: o valor inicial deve ser menor ou igual ao final");
      }
      if (f.adesao_centavos !== null && !inteiroNaoNegativo(f.adesao_centavos)) erro(fc, "Adesão da faixa deve ser vazia ou zero ou maior");
      if (f.participacao.tipo === "fixa" ? !inteiroNaoNegativo(f.participacao.centavos) : !(Number.isInteger(f.participacao.bps) && f.participacao.bps >= 0 && f.participacao.bps <= 10_000)) {
        erro(fc, "Participação inválida (fixa: centavos ≥ 0; percentual: 0 a 10000 bps)");
      }
      for (const [planoId, valor] of Object.entries(f.mensalidades)) {
        const plano = planoPorId.get(planoId);
        if (!plano || !Object.hasOwn(Object.fromEntries(planoPorId), planoId)) { erro(fc, `Mensalidade de plano inexistente: ${planoId}`); continue; }
        if (!plano.regionais.includes(t.regional)) erro(fc, `O plano ${planoId} não atende a regional ${t.regional} desta tabela`);
        if (categoria && plano.tipo_veiculo !== categoria.tipo_veiculo) erro(fc, `O plano ${planoId} é de ${plano.tipo_veiculo} e a categoria ${f.categoria} é de ${categoria.tipo_veiculo}`);
        if (!inteiroNaoNegativo(valor)) erro(fc, `Mensalidade do plano ${planoId} deve ser zero ou maior`);
      }
      (porCategoria.get(f.categoria) ?? porCategoria.set(f.categoria, []).get(f.categoria)!).push(f);
    });
    for (const [cat, faixas] of porCategoria) {
      const ordenadas = [...faixas].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
      for (let i = 1; i < ordenadas.length; i++) {
        if (ordenadas[i]!.fipe_de_centavos <= ordenadas[i - 1]!.fipe_ate_centavos) {
          erro(`tabelas.${t.id}.faixas`, `Faixas sobrepostas na categoria ${cat}`);
          break;
        }
      }
    }
  }
  return p;
}

const categoriaPorTipo = (c: Catalogo, tipo: string) => c.categorias.some((k) => k.tipo_veiculo === tipo);
