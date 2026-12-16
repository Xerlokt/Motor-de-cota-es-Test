import { describe, it, expect, beforeEach } from "vitest";
import { Negociacoes } from "@/application/use-cases/negociacoes";
import { CotarNegociacao } from "@/application/use-cases/cotar-negociacao";
import { ObterProposta } from "@/application/use-cases/obter-proposta";
import { InMemoryNegociacaoRepository } from "@/infrastructure/memory/in-memory-negociacao-repository";
import { InMemoryCatalogRepository } from "@/infrastructure/memory/in-memory-catalog-repository";
import { InMemoryCotacaoRepository } from "@/infrastructure/memory/in-memory-cotacao-repository";
import { InMemoryPerfilRepository } from "@/infrastructure/memory/in-memory-perfil-repository";
import type { Ator } from "@/domain/acesso";
import type { NovaNegociacao } from "@/domain/negociacao";
import { catalogo } from "../helpers/dados";

const ana: Ator = { id: "11111111-1111-4111-8111-111111111111", nome: "Ana Lima", papel: "vendedor", ativo: true };
const creta: NovaNegociacao = {
  cliente: { nome: "Maria Souza", celular: "(11) 98888-7777", email: "maria@x.com" },
  veiculo: { placa: "abc1d23", tipo: "carro", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "sp" },
};
const base = catalogo.bases[0]!.id;

let agora = new Date("2026-12-15T15:00:00.000Z");
let cotacoes: InMemoryCotacaoRepository, negs: InMemoryNegociacaoRepository, perfis: InMemoryPerfilRepository;
let neg: Negociacoes, cotar: CotarNegociacao, proposta: ObterProposta;
const clock = { agora: () => agora };

beforeEach(() => {
  agora = new Date("2026-12-15T15:00:00.000Z");
  negs = new InMemoryNegociacaoRepository();
  cotacoes = new InMemoryCotacaoRepository();
  perfis = new InMemoryPerfilRepository([{ id: ana.id, nome: "Ana Lima", email: "ana@x.com", papel: "vendedor", ativo: true, whatsapp: "5511999990000" }]);
  neg = new Negociacoes(negs, clock);
  cotar = new CotarNegociacao(negs, new InMemoryCatalogRepository(structuredClone(catalogo)), cotacoes, clock);
  proposta = new ObterProposta(cotacoes, negs, perfis, clock);
});

async function gerar() {
  const n = await neg.criar(ana, creta);
  const r = await cotar.gerar(ana, n.id, { base });
  if (!r.ok) throw new Error("cotação deveria ter dado certo");
  return r.cotacao;
}

describe("ObterProposta (link público)", () => {
  it("token válido devolve a proposta com número, vendedor, WhatsApp e planos do retrato", async () => {
    const c = await gerar();
    const p = await proposta.execute(c.token);
    expect(p).not.toBeNull();
    expect(p!.numero).toBe(c.numero);
    expect(p!.vendedor).toEqual({ nome: "Ana Lima", whatsapp: "5511999990000" });
    expect(p!.veiculo).toMatchObject({ marca: "Hyundai", ano_modelo: 2018 });
    expect(p!.resultado.status).toBe("ok");
    expect(p!.vencida).toBe(false);
  });

  it("não expõe celular, e-mail, placa nem id de usuário do cliente/vendedor", async () => {
    const c = await gerar();
    const json = JSON.stringify(await proposta.execute(c.token));
    expect(json).not.toContain("98888");
    expect(json).not.toContain("maria@x.com");
    expect(json).not.toContain("ABC1D23");
    expect(json).not.toContain(ana.id);
    expect(json).not.toContain("ana@x.com");
  });

  it("mostra só o primeiro nome do cliente", async () => {
    const c = await gerar();
    expect((await proposta.execute(c.token))!.cliente_nome).toBe("Maria");
  });

  it("token desconhecido ou que não é uuid vira null (404 genérico), sem consultar o banco por lixo", async () => {
    await gerar();
    expect(await proposta.execute("11111111-1111-4111-8111-aaaaaaaaaaaa")).toBeNull();
    for (const t of ["", "abc", "../../etc", "1' OR '1'='1", "x".repeat(5000)]) expect(await proposta.execute(t)).toBeNull();
  });

  it("validade R25: vale até a data+7; no dia seguinte está vencida", async () => {
    const c = await gerar();
    const ate = (await proposta.execute(c.token))!.resultado.valida_ate;
    expect(ate).toBe("2026-12-22");
    agora = new Date("2026-12-22T14:00:00.000Z");
    expect((await proposta.execute(c.token))!.vencida).toBe(false);
    agora = new Date("2026-12-23T14:00:00.000Z");
    expect((await proposta.execute(c.token))!.vencida).toBe(true);
  });

  it("vencimento usa o dia de São Paulo, não o do servidor (UTC)", async () => {
    const c = await gerar();
    agora = new Date("2026-12-23T01:30:00.000Z"); // ainda 22/12 22:30 em SP
    expect((await proposta.execute(c.token))!.vencida).toBe(false);
  });

  it("vendedor sem WhatsApp: proposta abre sem número; vendedor removido: usa o nome do retrato", async () => {
    const c = await gerar();
    await perfis.alterar(ana.id, { whatsapp: null });
    expect((await proposta.execute(c.token))!.vendedor).toEqual({ nome: "Ana Lima" });
    const sem = new ObterProposta(cotacoes, negs, new InMemoryPerfilRepository([]), clock);
    expect((await sem.execute(c.token))!.vendedor).toEqual({ nome: "Ana Lima" });
  });

  it("veículo fora da tabela também abre, com o motivo", async () => {
    const n = await neg.criar(ana, { ...creta, veiculo: { ...creta.veiculo, valor_fipe_centavos: 999_999_999 } });
    const r = await cotar.gerar(ana, n.id, { base });
    if (!r.ok) throw new Error("deveria gravar");
    const p = await proposta.execute(r.cotacao.token);
    expect(p!.resultado.status).toBe("fora_da_tabela");
    expect(p!.resultado.status === "fora_da_tabela" && p!.resultado.mensagem).toBeTruthy();
  });
});
