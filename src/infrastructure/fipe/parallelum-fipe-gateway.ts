import { FipeIndisponivelError, type FipeGateway, type OpcaoFipe, type ValorFipe } from "@/application/ports/fipe-gateway";
import type { TipoVeiculo } from "@/domain/types";

const BASE = "https://fipe.parallelum.com.br/api/v2";
const TIPO: Record<TipoVeiculo, string> = { carro: "cars", moto: "motorcycles", caminhao: "trucks" };
type Fetcher = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<Response>;

/** "R$ 77.829,00" → 7782900. Qualquer outra coisa → null. */
function precoParaCentavos(preco: unknown): number | null {
  if (typeof preco !== "string") return null;
  const m = /^R\$\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/.exec(preco.trim());
  if (!m) return null;
  const centavos = Number(m[1]!.replace(/\./g, "")) * 100 + Number(m[2]);
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : null;
}

export class ParallelumFipeGateway implements FipeGateway {
  private readonly cache = new Map<string, { ate: number; valor: unknown }>();
  private readonly timeoutMs: number;
  private readonly ttlMs: number;
  private readonly agora: () => number;
  private readonly maxEntradas: number;
  private readonly emAndamento = new Map<string, Promise<unknown>>();

  constructor(private readonly fetcher: Fetcher = fetch as Fetcher, opcoes: { timeoutMs?: number; ttlMs?: number; agora?: () => number; maxEntradas?: number } = {}) {
    this.timeoutMs = opcoes.timeoutMs ?? 8000;
    this.ttlMs = opcoes.ttlMs ?? 60 * 60 * 1000;
    this.agora = opcoes.agora ?? Date.now;
    this.maxEntradas = opcoes.maxEntradas ?? 500;
  }

  async marcas(tipo: TipoVeiculo) {
    return this.lista(`/${TIPO[tipo]}/brands`);
  }
  async modelos(tipo: TipoVeiculo, marca: string) { return this.lista(`/${TIPO[tipo]}/brands/${enc(marca, CODIGO)}/models`); }
  async anos(tipo: TipoVeiculo, marca: string, modelo: string) { return this.lista(`/${TIPO[tipo]}/brands/${enc(marca, CODIGO)}/models/${enc(modelo, CODIGO)}/years`); }

  async valor(tipo: TipoVeiculo, marca: string, modelo: string, ano: string): Promise<ValorFipe> {
    const d = (await this.buscar(`/${TIPO[tipo]}/brands/${enc(marca, CODIGO)}/models/${enc(modelo, CODIGO)}/years/${enc(ano, ANO)}`)) as Record<string, unknown> | null;
    const valor = precoParaCentavos(d?.price);
    // Zero km vem como 32000: vale como o ano corrente.
    const anoModelo = d?.modelYear === 32000 ? new Date(this.agora()).getFullYear() : d?.modelYear;
    if (!d || typeof d !== "object" || Array.isArray(d) || valor === null || !Number.isInteger(anoModelo) || (anoModelo as number) < 1900 || (anoModelo as number) > 2100) throw new FipeIndisponivelError("A FIPE devolveu uma resposta que não deu para ler. Digite o valor à mão.");
    return {
      marca: String(d.brand ?? ""), modelo: String(d.model ?? ""), ano_modelo: anoModelo as number, combustivel: String(d.fuel ?? ""),
      codigo_fipe: String(d.codeFipe ?? ""), mes_referencia: String(d.referenceMonth ?? ""), valor_centavos: valor,
    };
  }

  private async lista(caminho: string): Promise<OpcaoFipe[]> {
    const guardado = this.cache.get(caminho);
    if (guardado && guardado.ate > this.agora()) return guardado.valor as OpcaoFipe[];
    // Pedidos iguais ao mesmo tempo compartilham a mesma chamada (poupa o limite de uso da API).
    const andando = this.emAndamento.get(caminho);
    if (andando) return (await andando) as OpcaoFipe[];
    const promessa = this.carregarLista(caminho).finally(() => this.emAndamento.delete(caminho));
    this.emAndamento.set(caminho, promessa);
    return promessa;
  }

  private async carregarLista(caminho: string): Promise<OpcaoFipe[]> {
    const bruto = await this.buscar(caminho);
    if (!Array.isArray(bruto)) throw new FipeIndisponivelError("A FIPE devolveu uma resposta que não deu para ler.");
    const lista = bruto.filter((x): x is { code: string | number; name: string } => !!x && typeof x.name === "string" && x.code != null)
      .map((x) => ({ codigo: String(x.code), nome: x.name }));
    this.cache.set(caminho, { ate: this.agora() + this.ttlMs, valor: lista });
    while (this.cache.size > this.maxEntradas) this.cache.delete(this.cache.keys().next().value!);
    return lista;
  }

  private async buscar(caminho: string): Promise<unknown> {
    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), this.timeoutMs);
    try {
      const r = await this.fetcher(BASE + caminho, { signal: controle.signal, headers: { accept: "application/json" } });
      if (!r.ok) throw new FipeIndisponivelError(r.status === 429 ? "A FIPE recusou por excesso de consultas. Digite o valor à mão ou tente em instantes." : undefined);
      return await r.json();
    } catch (e) {
      throw e instanceof FipeIndisponivelError ? e : new FipeIndisponivelError();
    } finally { clearTimeout(timer); }
  }
}

const CODIGO = /^\d{1,8}$/;
const ANO = /^[\w-]{1,12}$/;
/** Só códigos no formato da FIPE entram na URL: nada de ".." nem barras. */
function enc(s: string, formato: RegExp): string {
  if (typeof s !== "string" || !formato.test(s)) throw new FipeIndisponivelError("Código da FIPE inválido.");
  return encodeURIComponent(s);
}
