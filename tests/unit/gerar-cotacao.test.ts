import { describe, it, expect, beforeEach } from "vitest";
import { GerarCotacao } from "@/application/use-cases/gerar-cotacao";
import { InMemoryCatalogRepository } from "@/infrastructure/memory/in-memory-catalog-repository";
import { InMemoryCotacaoRepository } from "@/infrastructure/memory/in-memory-cotacao-repository";
import type { CotacaoEntrada } from "@/domain/calcular-cotacao";
import { catalogo } from "../helpers/dados";

const USUARIO = { id: "11111111-1111-4111-8111-111111111111", nome: "Vendedora Teste" };
const P01: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, plano: "principal",
};
const P06: CotacaoEntrada = { ...P01, marca: "BMW", modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", valor_fipe_centavos: 16_736_800, plano: undefined };

let cat: InMemoryCatalogRepository;
let cotacoes: InMemoryCotacaoRepository;
let usecase: GerarCotacao;
const agora = new Date("2026-12-14T15:30:00.000Z");

beforeEach(() => {
  cat = new InMemoryCatalogRepository(structuredClone(catalogo));
  cotacoes = new InMemoryCotacaoRepository();
  usecase = new GerarCotacao(cat, cotacoes, { agora: () => agora });
});

describe("GerarCotacao (R26)", () => {
  it("cotação ok é gravada com número, data/hora, quem cotou e o veículo", async () => {
    const r = await usecase.execute({ entrada: P01, usuario: USUARIO, placa: "ABC1D23" });
    if (!r.ok) throw new Error("esperava ok");
    expect(r.cotacao).toMatchObject({
      numero: 1, criada_em: "2026-12-14T15:30:00.000Z", usuario_id: USUARIO.id, usuario_nome: USUARIO.nome,
      veiculo: { placa: "ABC1D23", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "SP", tipo: "carro" },
      resultado: { status: "ok", regional: "sudeste", tabela: "sudeste-2026-09-30", categoria: "carro", valida_ate: "2026-12-21" },
    });
    expect(r.cotacao.token).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("guarda por plano: nome, serviços como texto, adicionais, mensalidades, adesão e o escolhido", async () => {
    const r = await usecase.execute({ entrada: { ...P01, adicionais: { principal: ["vidros_75"] }, cupom_pct: 10 }, usuario: USUARIO });
    if (!r.ok || r.cotacao.resultado.status !== "ok") throw new Error("esperava ok");
    const principal = r.cotacao.resultado.planos.find((p) => p.plano === "principal")!;
    expect(principal.selecionado).toBe(true);
    expect(principal.servicos.every((s) => typeof s === "string")).toBe(true);
    expect(principal.adicionais_oferecidos.length).toBeGreaterThan(0);
    expect(principal.adicionais_marcados).toEqual(["vidros_75"]);
    expect(principal).toMatchObject({ mensalidade_original_centavos: 32_905, cupom_pct: 10, adesao_original_centavos: 24_999, adesao_final_centavos: 24_999 });
  });

  it("números são sequenciais", async () => {
    const a = await usecase.execute({ entrada: P01, usuario: USUARIO });
    const b = await usecase.execute({ entrada: P01, usuario: USUARIO });
    expect([a, b].map((x) => (x.ok ? x.cotacao.numero : -1))).toEqual([1, 2]);
  });

  it("veículo fora da tabela também é gravado, sem planos e com o motivo", async () => {
    const r = await usecase.execute({ entrada: P06, usuario: USUARIO });
    if (!r.ok) throw new Error("esperava gravar");
    expect(r.cotacao.resultado).toMatchObject({ status: "fora_da_tabela", motivo: "acima_do_teto", teto_centavos: 15_000_000 });
    expect(r.cotacao.resultado).not.toHaveProperty("planos");
    expect(await cotacoes.buscarPorToken(r.cotacao.token)).not.toBeNull();
  });

  it("erro de cálculo não grava nada e devolve o código", async () => {
    const r = await usecase.execute({ entrada: { ...P01, uf: "XX" }, usuario: USUARIO });
    expect(r).toMatchObject({ ok: false, erro: { code: "uf_sem_regional" } });
    expect(await cotacoes.listar()).toHaveLength(0);
  });

  it("o retrato nunca muda: nem se a tabela de preços mudar depois", async () => {
    const r = await usecase.execute({ entrada: P01, usuario: USUARIO });
    if (!r.ok) throw new Error("esperava ok");
    const antes = JSON.stringify(await cotacoes.buscarPorToken(r.cotacao.token));

    const tabela = (await cat.carregar()).tabelas.find((t) => t.id === "sudeste-2026-09-30")!;
    tabela.faixas.forEach((f) => Object.keys(f.mensalidades).forEach((k) => (f.mensalidades[k] = 1)));
    const nova = await usecase.execute({ entrada: P01, usuario: USUARIO });

    expect(JSON.stringify(await cotacoes.buscarPorToken(r.cotacao.token))).toBe(antes);
    if (!nova.ok || nova.cotacao.resultado.status !== "ok") throw new Error("esperava ok");
    expect(nova.cotacao.numero).toBe(2); // cotação velha não é corrigida: faz-se uma nova
    expect(nova.cotacao.resultado.planos[0]!.mensalidade_original_centavos).toBe(1);
  });

  it("mexer no objeto devolvido não altera o que está gravado", async () => {
    const r = await usecase.execute({ entrada: P01, usuario: USUARIO });
    if (!r.ok || r.cotacao.resultado.status !== "ok") throw new Error("esperava ok");
    const antes = JSON.stringify(await cotacoes.buscarPorToken(r.cotacao.token));
    r.cotacao.resultado.planos[0]!.mensalidade_final_centavos = 0;
    r.cotacao.veiculo.marca = "Outra";
    expect(JSON.stringify(await cotacoes.buscarPorToken(r.cotacao.token))).toBe(antes);
  });
});
