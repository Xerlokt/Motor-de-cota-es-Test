import { describe, it, expect, beforeEach, vi } from "vitest";
import { ConfigurarCatalogo } from "@/application/use-cases/configurar-catalogo";
import { AcessoNegadoError, ConfigInvalidaError, NaoAutenticadoError } from "@/application/errors";
import { InMemoryCatalog } from "@/infrastructure/memory/in-memory-catalog";
import { calcularCotacao, type CotacaoEntrada } from "@/domain/calcular-cotacao";
import type { Ator } from "@/domain/acesso";
import type { Catalogo, Tabela } from "@/domain/types";
import { catalogo } from "../helpers/dados";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };
const vendedor: Ator = { id: "v", nome: "Vera", papel: "vendedor", ativo: true };
const P01: CotacaoEntrada = {
  data: "2026-12-14", base: "ligados-internos", uf: "SP", tipo: "carro", marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900,
};

let store: InMemoryCatalog;
let uc: ConfigurarCatalogo;
let mudou: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  store = new InMemoryCatalog(structuredClone(catalogo) as Catalogo);
  mudou = vi.fn<() => void>();
  uc = new ConfigurarCatalogo(store, store, mudou);
});
const estado = () => JSON.stringify(store.snapshot());

describe("autorização", () => {
  it("vendedor e anônimo não listam, salvam nem removem; nada muda", async () => {
    const antes = estado();
    for (const ator of [vendedor, null]) {
      const erro = ator ? AcessoNegadoError : NaoAutenticadoError;
      await expect(uc.listar(ator)).rejects.toThrow(erro);
      await expect(uc.salvar(ator, "regionais", { id: "x", nome: "X", ufs: [] })).rejects.toThrow(erro);
      await expect(uc.remover(ator, "regionais", "sul")).rejects.toThrow(erro);
    }
    expect(estado()).toBe(antes);
    expect(mudou).not.toHaveBeenCalled();
  });
});

describe("edição pelo administrador", () => {
  it("cria uma regional nova e avisa que o catálogo mudou", async () => {
    await uc.salvar(admin, "regionais", { id: "exterior", nome: "Exterior", ufs: [] });
    expect((await uc.listar(admin)).regionais.map((r) => r.id)).toContain("exterior");
    expect(mudou).toHaveBeenCalledTimes(1);
  });
  it("edita uma existente sem mudar a posição", async () => {
    await uc.salvar(admin, "regionais", { id: "sul", nome: "Sul Brasil", ufs: ["PR", "RS", "SC"] });
    const rs = (await uc.listar(admin)).regionais;
    expect(rs[0]).toMatchObject({ id: "sul", nome: "Sul Brasil" });
    expect(rs).toHaveLength(5);
  });
  it("rejeita o que deixaria o catálogo inconsistente e não grava nem avisa", async () => {
    const antes = estado();
    const erro = await uc.salvar(admin, "regionais", { id: "x", nome: "X", ufs: ["SP"] }).catch((e) => e);
    expect(erro).toBeInstanceOf(ConfigInvalidaError);
    expect((erro as ConfigInvalidaError).problemas.length).toBeGreaterThan(0);
    expect(estado()).toBe(antes);
    expect(mudou).not.toHaveBeenCalled();
  });
  it("não remove o que está em uso (regional usada por base, plano e tabela)", async () => {
    await expect(uc.remover(admin, "regionais", "sul")).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.remover(admin, "servicos", "colisao")).rejects.toThrow(ConfigInvalidaError);
    await expect(uc.remover(admin, "adicionais", "vidros_75")).rejects.toThrow(ConfigInvalidaError);
  });
  it("remove o que não está em uso", async () => {
    await uc.salvar(admin, "servicos", { id: "novo", nome: "Novo" });
    await uc.remover(admin, "servicos", "novo");
    expect((await uc.listar(admin)).servicos.some((s) => s.id === "novo")).toBe(false);
  });
  it("remover id inexistente é erro claro", async () => {
    await expect(uc.remover(admin, "bases", "nao-existe")).rejects.toThrow(ConfigInvalidaError);
  });
});

describe("a Configuração muda a cotação (nada fixo no código)", () => {
  it("editar a mensalidade de uma faixa muda o resultado", async () => {
    const antes = calcularCotacao(await uc.listar(admin), P01);
    if (antes.status !== "ok") throw new Error("esperava ok");
    expect(antes.planos[0]!.mensalidade_original_centavos).toBe(27_505);

    const t = structuredClone((await uc.listar(admin)).tabelas.find((x) => x.id === "sudeste-2026-09-30")!) as Tabela;
    t.faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos <= 7_782_900 && 7_782_900 <= f.fipe_ate_centavos)!.mensalidades["essencial"] = 30_000;
    await uc.salvar(admin, "tabelas", t);

    const depois = calcularCotacao(await uc.listar(admin), P01);
    if (depois.status !== "ok") throw new Error("esperava ok");
    expect(depois.planos[0]!.mensalidade_original_centavos).toBe(30_000);
  });
  it("mudar o preço de um adicional na composição do plano muda a mensalidade final", async () => {
    const plano = structuredClone((await uc.listar(admin)).planos.find((p) => p.id === "essencial")!);
    plano.composicao.sudeste!.adicionais.find((a) => a.adicional === "vidros_75")!.preco_centavos = 9_999;
    await uc.salvar(admin, "planos", plano);
    const r = calcularCotacao(await uc.listar(admin), { ...P01, plano: "essencial", adicionais: { essencial: ["vidros_75"] } });
    if (r.status !== "ok") throw new Error("esperava ok");
    expect(r.planos[0]!.adicionais_centavos).toBe(9_999);
  });
  it("mover um estado de regional muda a regional e a tabela usadas na cotação (R1)", async () => {
    const regionais = (await uc.listar(admin)).regionais;
    const sudeste = regionais.find((r) => r.id === "sudeste")!;
    const sul = regionais.find((r) => r.id === "sul")!;
    await uc.salvar(admin, "regionais", { ...sudeste, ufs: sudeste.ufs.filter((u) => u !== "SP") });
    await uc.salvar(admin, "regionais", { ...sul, ufs: [...sul.ufs, "SP"] });
    expect(calcularCotacao(await uc.listar(admin), P01)).toMatchObject({ status: "ok", regional: "sul", tabela: "sul-2026-09-30" });
  });
});

describe("criar x editar", () => {
  it("criar com id que já existe é recusado e não sobrescreve", async () => {
    const antes = estado();
    const existente = store.snapshot().regionais[0]!;
    const erro = await uc.salvar(admin, "regionais", { id: existente.id, nome: "Outra", ufs: [] }, { criar: true }).catch((e) => e);
    expect(erro).toBeInstanceOf(ConfigInvalidaError);
    expect((erro as ConfigInvalidaError).problemas[0]!.mensagem).toMatch(/já existe/i);
    expect(estado()).toBe(antes);
  });
  it("criar com id novo funciona; editar sem a opção continua sobrescrevendo", async () => {
    await uc.salvar(admin, "regionais", { id: "nova_x", nome: "Nova X", ufs: [] }, { criar: true });
    await uc.salvar(admin, "regionais", { id: "nova_x", nome: "Nova X2", ufs: [] });
    expect(store.snapshot().regionais.find((r) => r.id === "nova_x")!.nome).toBe("Nova X2");
  });
  it("tabela com formato quebrado vira erro de validação, não erro genérico", async () => {
    const t = { id: "t", regional: "sul", nome: "T", vigente_de: "2026-01-01", vigente_ate: null, adesao_padrao_centavos: 0, lista_de_veiculos: "x", teto_centavos: {}, faixas: [{ categoria: "a" }] };
    await expect(uc.salvar(admin, "tabelas", t as never)).rejects.toThrow(ConfigInvalidaError);
  });
});
