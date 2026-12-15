import { describe, it, expect, vi } from "vitest";
import { ParallelumFipeGateway } from "@/infrastructure/fipe/parallelum-fipe-gateway";
import { FipeIndisponivelError } from "@/application/ports/fipe-gateway";

const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

describe("ParallelumFipeGateway", () => {
  it("lista marcas com o tipo certo na URL (carro → cars)", async () => {
    const fetcher = vi.fn(async (_url: string) => resposta([{ code: "26", name: "VW - VolksWagen" }, { code: "59", name: "Hyundai" }]));
    const g = new ParallelumFipeGateway(fetcher as never);
    expect(await g.marcas("carro")).toEqual([{ codigo: "26", nome: "VW - VolksWagen" }, { codigo: "59", nome: "Hyundai" }]);
    expect(fetcher.mock.calls[0]![0]).toBe("https://fipe.parallelum.com.br/api/v2/cars/brands");
    await g.marcas("moto"); await g.marcas("caminhao");
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining([expect.stringContaining("/motorcycles/brands"), expect.stringContaining("/trucks/brands")]));
  });
  it("modelos e anos usam os códigos escolhidos; código é escapado na URL", async () => {
    const fetcher = vi.fn(async (_url: string) => resposta([{ code: "1", name: "Creta" }]));
    const g = new ParallelumFipeGateway(fetcher as never);
    await g.modelos("carro", "59");
    await g.anos("carro", "59", "9940");
    expect(fetcher.mock.calls[0]![0]).toBe("https://fipe.parallelum.com.br/api/v2/cars/brands/59/models");
    expect(fetcher.mock.calls[1]![0]).toBe("https://fipe.parallelum.com.br/api/v2/cars/brands/59/models/9940/years");
  });
  it("valor: converte 'R$ 77.829,00' em centavos sem erro de ponto flutuante", async () => {
    const g = new ParallelumFipeGateway((async () => resposta({
      brand: "Hyundai", model: "Creta Attitude 1.6 16V Flex Aut.", modelYear: 2018, fuel: "Gasolina", codeFipe: "041103-6", referenceMonth: "dezembro de 2026", price: "R$ 77.829,00",
    })) as never);
    expect(await g.valor("carro", "59", "1", "2018-1")).toEqual({
      marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, combustivel: "Gasolina", codigo_fipe: "041103-6", mes_referencia: "dezembro de 2026", valor_centavos: 7_782_900,
    });
  });
  it("preço ilegível ou resposta estranha vira FipeIndisponivelError, não valor errado", async () => {
    for (const corpo of [{ price: "abc", modelYear: 2018 }, { price: "R$ 0,00", modelYear: 2018 }, {}, [], null, { price: "R$ 10,00", modelYear: "x" }]) {
      const g = new ParallelumFipeGateway((async () => resposta(corpo)) as never);
      await expect(g.valor("carro", "1", "1", "1-1")).rejects.toThrow(FipeIndisponivelError);
    }
    const g = new ParallelumFipeGateway((async () => resposta({ não: "lista" })) as never);
    await expect(g.marcas("carro")).rejects.toThrow(FipeIndisponivelError);
  });
  it("HTTP de erro (429 limite de uso), rede caída e demora viram FipeIndisponivelError", async () => {
    await expect(new ParallelumFipeGateway((async () => resposta({}, 429)) as never).marcas("carro")).rejects.toThrow(FipeIndisponivelError);
    await expect(new ParallelumFipeGateway((async () => { throw new Error("ECONNRESET"); }) as never).marcas("carro")).rejects.toThrow(FipeIndisponivelError);
    const lento = new ParallelumFipeGateway(((_u: string, init?: { signal?: AbortSignal }) => new Promise((_, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("abort"))))) as never, { timeoutMs: 20 });
    await expect(lento.marcas("carro")).rejects.toThrow(FipeIndisponivelError);
  });
  it("guarda a lista em cache por um tempo (poupa o limite de uso da API)", async () => {
    const fetcher = vi.fn(async (_url: string) => resposta([{ code: "1", name: "A" }]));
    let agora = 0;
    const g = new ParallelumFipeGateway(fetcher as never, { ttlMs: 1000, agora: () => agora });
    await g.marcas("carro"); await g.marcas("carro");
    expect(fetcher).toHaveBeenCalledTimes(1);
    agora = 2000; await g.marcas("carro");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe("ParallelumFipeGateway: validação e limites", () => {
  it("códigos fora do formato nunca chegam à API (nem '..')", async () => {
    const fetcher = vi.fn(async (_url: string) => resposta([]));
    const g = new ParallelumFipeGateway(fetcher as never);
    for (const ruim of ["..", "a/b", "", "1 2", "x".repeat(40)]) await expect(g.modelos("carro", ruim)).rejects.toThrow(FipeIndisponivelError);
    await expect(g.valor("carro", "1", "2", "../x")).rejects.toThrow(FipeIndisponivelError);
    expect(fetcher).not.toHaveBeenCalled();
    await g.anos("carro", "59", "5940");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("pedidos iguais ao mesmo tempo viram uma chamada só, e o cache tem tamanho máximo", async () => {
    const fetcher = vi.fn(async (_url: string) => resposta([{ code: "1", name: "A" }]));
    const g = new ParallelumFipeGateway(fetcher as never, { maxEntradas: 3 });
    await Promise.all([g.marcas("carro"), g.marcas("carro"), g.marcas("carro")]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    for (const m of ["1", "2", "3", "4", "5"]) await g.modelos("carro", m);
    await g.marcas("carro"); // a mais antiga já saiu do cache
    expect(fetcher.mock.calls.filter((c) => String(c[0]).endsWith("/cars/brands")).length).toBe(2);
  });
  it("zero km (ano 32000) vale como o ano corrente", async () => {
    const g = new ParallelumFipeGateway((async () => resposta({ brand: "X", model: "Y", modelYear: 32000, fuel: "G", codeFipe: "1", referenceMonth: "m", price: "R$ 10.000,00" })) as never, { agora: () => new Date("2026-12-15T12:00:00Z").getTime() });
    expect((await g.valor("carro", "1", "2", "32000-1")).ano_modelo).toBe(2026);
  });
});
