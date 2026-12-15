import { describe, it, expect, beforeEach } from "vitest";
import { Negociacoes } from "@/application/use-cases/negociacoes";
import { CotarNegociacao } from "@/application/use-cases/cotar-negociacao";
import { AcessoNegadoError, ConfigInvalidaError, NaoAutenticadoError } from "@/application/errors";
import { InMemoryNegociacaoRepository } from "@/infrastructure/memory/in-memory-negociacao-repository";
import { InMemoryCatalogRepository } from "@/infrastructure/memory/in-memory-catalog-repository";
import { InMemoryCotacaoRepository } from "@/infrastructure/memory/in-memory-cotacao-repository";
import type { Ator } from "@/domain/acesso";
import type { NovaNegociacao } from "@/domain/negociacao";
import { catalogo } from "../helpers/dados";

const ana: Ator = { id: "11111111-1111-4111-8111-111111111111", nome: "Ana", papel: "vendedor", ativo: true };
const beto: Ator = { id: "22222222-2222-4222-8222-222222222222", nome: "Beto", papel: "vendedor", ativo: true };
const adm: Ator = { id: "33333333-3333-4333-8333-333333333333", nome: "Admin", papel: "admin", ativo: true };
const inativo: Ator = { ...ana, ativo: false };

const creta: NovaNegociacao = {
  cliente: { nome: "Maria Souza", celular: "(11) 99999-0000", email: "maria@x.com" },
  veiculo: { placa: "abc1d23", tipo: "carro", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "sp" },
};
// 14/12 às 22:30 em São Paulo já é 15/12 em UTC: a cotação deve usar o dia de SP.
const agora = new Date("2026-12-15T01:30:00.000Z");

let repo: InMemoryNegociacaoRepository, cotacoes: InMemoryCotacaoRepository, neg: Negociacoes, cotar: CotarNegociacao;
beforeEach(() => {
  repo = new InMemoryNegociacaoRepository();
  cotacoes = new InMemoryCotacaoRepository();
  const clock = { agora: () => agora };
  neg = new Negociacoes(repo, clock);
  cotar = new CotarNegociacao(repo, new InMemoryCatalogRepository(structuredClone(catalogo)), cotacoes, clock);
});

describe("Negociacoes", () => {
  it("anônimo e usuário desativado não fazem nada", async () => {
    await expect(neg.criar(null, creta)).rejects.toThrow(NaoAutenticadoError);
    await expect(neg.listar(null)).rejects.toThrow(NaoAutenticadoError);
    await expect(neg.criar(inativo, creta)).rejects.toThrow(AcessoNegadoError);
  });
  it("cria normalizando: celular só dígitos, placa e UF em maiúsculas, vendedor = quem criou", async () => {
    const n = await neg.criar(ana, creta);
    expect(n).toMatchObject({ etapa: "novo_lead", vendedor_id: ana.id, vendedor_nome: "Ana", criada_em: agora.toISOString() });
    expect(n.cliente.celular).toBe("11999990000");
    expect(n.veiculo).toMatchObject({ placa: "ABC1D23", uf: "SP" });
  });
  it("dado inválido: erro com os campos, nada é gravado", async () => {
    const erro = await neg.criar(ana, { ...creta, cliente: { nome: "", celular: "1" } }).catch((e) => e);
    expect(erro).toBeInstanceOf(ConfigInvalidaError);
    expect((erro as ConfigInvalidaError).problemas.map((p) => p.campo)).toEqual(expect.arrayContaining(["cliente.nome", "cliente.celular"]));
    expect(await repo.listar()).toHaveLength(0);
  });
  it("vendedor só enxerga e mexe nas dele; admin em todas", async () => {
    const a = await neg.criar(ana, creta);
    await neg.criar(beto, creta);
    expect((await neg.listar(ana)).map((n) => n.vendedor_id)).toEqual([ana.id]);
    expect(await neg.listar(adm)).toHaveLength(2);
    await expect(neg.obter(beto, a.id)).rejects.toThrow(AcessoNegadoError);
    await expect(neg.mover(beto, a.id, "venda")).rejects.toThrow(AcessoNegadoError);
    expect((await neg.obter(adm, a.id)).id).toBe(a.id);
  });
  it("mover: etapa válida, diferente da atual; perdida guarda o motivo", async () => {
    const a = await neg.criar(ana, creta);
    expect((await neg.mover(ana, a.id, "em_negociacao")).etapa).toBe("em_negociacao");
    await expect(neg.mover(ana, a.id, "em_negociacao")).rejects.toThrow(ConfigInvalidaError);
    await expect(neg.mover(ana, a.id, "inventada" as never)).rejects.toThrow(ConfigInvalidaError);
    expect(await neg.mover(ana, a.id, "perdida", "Achou mais barato")).toMatchObject({ etapa: "perdida", motivo_perda: "Achou mais barato" });
  });
  it("negociação que não existe", async () => {
    await expect(neg.obter(ana, "00000000-0000-4000-8000-000000000000")).rejects.toThrow(ConfigInvalidaError);
  });
});

describe("CotarNegociacao", () => {
  const ajustes = { base: "ligados-internos" };

  it("prévia mostra os planos sem gravar nada, com a data de hoje em São Paulo", async () => {
    const a = await neg.criar(ana, creta);
    const r = await cotar.previa(ana, a.id, ajustes);
    expect(r.status).toBe("ok");
    expect((await cotacoes.listar())).toHaveLength(0);
    expect(r.status === "ok" && r.planos.map((p) => p.plano)).toEqual(["essencial", "principal"]);
  });
  it("gerar grava o retrato ligado à negociação, move para 'cotação' e usa o dia de SP", async () => {
    const a = await neg.criar(ana, creta);
    const r = await cotar.gerar(ana, a.id, { ...ajustes, plano: "principal", cupom_pct: 10 });
    if (!r.ok) throw new Error("esperava ok");
    expect(r.cotacao).toMatchObject({ negociacao_id: a.id, usuario_id: ana.id, entrada: { data: "2026-12-14", plano: "principal", cupom_pct: 10 } });
    expect(r.cotacao.resultado.status === "ok" && r.cotacao.resultado.valida_ate).toBe("2026-12-21");
    expect((await neg.obter(ana, a.id)).etapa).toBe("cotacao");
    expect(await cotar.cotacoesDaNegociacao(ana, a.id)).toHaveLength(1);
  });
  it("gerar de novo cria outra cotação (a velha não muda) e não tira a negociação de etapa adiantada", async () => {
    const a = await neg.criar(ana, creta);
    await cotar.gerar(ana, a.id, ajustes);
    await neg.mover(ana, a.id, "em_negociacao");
    await cotar.gerar(ana, a.id, { ...ajustes, plano: "essencial" });
    expect((await cotar.cotacoesDaNegociacao(ana, a.id))).toHaveLength(2);
    expect((await neg.obter(ana, a.id)).etapa).toBe("em_negociacao");
  });
  it("veículo fora da tabela é gravado com o motivo; erro de cálculo não grava", async () => {
    const bmw = await neg.criar(ana, { ...creta, veiculo: { ...creta.veiculo, marca: "BMW", modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", valor_fipe_centavos: 16_736_800 } });
    const r = await cotar.gerar(ana, bmw.id, ajustes);
    expect(r.ok && r.cotacao.resultado.status).toBe("fora_da_tabela");
    const erro = await cotar.gerar(ana, bmw.id, { base: "nao-existe" });
    expect(erro.ok).toBe(false);
    expect(await cotacoes.listar()).toHaveLength(1);
  });
  it("só o dono (ou admin) cota; anônimo não", async () => {
    const a = await neg.criar(ana, creta);
    await expect(cotar.previa(beto, a.id, ajustes)).rejects.toThrow(AcessoNegadoError);
    await expect(cotar.gerar(null, a.id, ajustes)).rejects.toThrow(NaoAutenticadoError);
    await expect(cotar.cotacoesDaNegociacao(beto, a.id)).rejects.toThrow(AcessoNegadoError);
    expect((await cotar.previa(adm, a.id, ajustes)).status).toBe("ok");
  });
  it("ajustes são só os permitidos: dados do veículo vêm da negociação, não do formulário", async () => {
    const a = await neg.criar(ana, creta);
    const r = await cotar.gerar(ana, a.id, { ...ajustes, valor_fipe_centavos: 1, marca: "X" } as never);
    if (!r.ok) throw new Error("esperava ok");
    expect(r.cotacao.entrada.valor_fipe_centavos).toBe(7_782_900);
    expect(r.cotacao.entrada.marca).toBe("Hyundai");
  });
});

describe("correções da revisão", () => {
  const ajustes = { base: "ligados-internos" };
  it("gerar não puxa de volta uma negociação que já foi movida adiante por outra ação", async () => {
    const a = await neg.criar(ana, creta);
    const original = repo.mover.bind(repo);
    // simula outra aba movendo para 'venda' entre a leitura e o fim da geração
    repo.mover = async (id, etapa, em, motivo) => original(id, etapa, em, motivo);
    await repo.mover(a.id, "venda", agora.toISOString());
    await cotar.gerar(ana, a.id, ajustes);
    expect((await neg.obter(ana, a.id)).etapa).toBe("venda");
  });
  it("se mover a etapa falhar depois de gravar, a cotação continua valendo (sem erro para o vendedor)", async () => {
    const a = await neg.criar(ana, creta);
    repo.moverSe = async () => { throw new Error("banco caiu"); };
    const r = await cotar.gerar(ana, a.id, ajustes);
    expect(r.ok).toBe(true);
    expect(await cotacoes.listar()).toHaveLength(1);
  });
  it("cupom inválido chega ao motor e é recusado, não some", async () => {
    const a = await neg.criar(ana, creta);
    expect((await cotar.previa(ana, a.id, { ...ajustes, cupom_pct: Number.NaN })).status).toBe("erro");
    expect((await cotar.previa(ana, a.id, { ...ajustes, cupom_pct: 20 })).status).toBe("erro");
  });
  it("id que não é uuid é 'não encontrada' sem ir ao repositório; falha do banco não vira 'não encontrada'", async () => {
    await expect(neg.obter(ana, "../x")).rejects.toThrow(ConfigInvalidaError);
    repo.buscar = async () => { throw new Error("banco caiu"); };
    const a = "00000000-0000-4000-8000-000000000000";
    await expect(neg.obter(ana, a)).rejects.toThrow("banco caiu");
  });
});
