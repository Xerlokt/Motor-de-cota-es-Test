import type { Adicional, Base, Regional, Servico } from "@/domain/types";
import { reaisParaCentavos, slugify } from "./formatacao";

/** Lê o que veio do formulário. Não valida regra de negócio: isso é do `validarCatalogo`, no caso de uso. */
const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? "").trim();
const lista = (fd: FormData, campo: string) => fd.getAll(campo).map((v) => String(v));
const idDe = (fd: FormData, nome: string) => texto(fd, "id") || slugify(nome);
const TAMANHO_MAXIMO_JSON = 2_000_000;

export function lerRegional(fd: FormData): Regional {
  const nome = texto(fd, "nome");
  const ufs = texto(fd, "ufs").toUpperCase().split(/[\s,;]+/).filter(Boolean);
  return { id: idDe(fd, nome), nome, ufs };
}

export function lerBase(fd: FormData): Base {
  const nome = texto(fd, "nome");
  const publico = texto(fd, "publico");
  return { id: idDe(fd, nome), nome, ...(publico ? { publico } : {}), regionais: lista(fd, "regionais") };
}

export function lerServico(fd: FormData): Servico {
  const nome = texto(fd, "nome");
  const tipo = texto(fd, "tipo");
  const descricao = texto(fd, "descricao");
  return { id: idDe(fd, nome), nome, ...(tipo ? { tipo } : {}), ...(descricao ? { descricao } : {}) };
}

export function lerAdicional(fd: FormData): Adicional {
  const nome = texto(fd, "nome");
  // Preço ilegível vira NaN de propósito: a validação recusa, em vez de gravar zero sem avisar.
  return { id: idDe(fd, nome), nome, preco_centavos: reaisParaCentavos(texto(fd, "preco")) ?? Number.NaN, conflita_com: lista(fd, "conflita_com") };
}

/** Campo escondido com JSON vindo dos editores (faixas, composição do plano). Lixo ou tamanho absurdo → undefined. */
export function lerJson(fd: FormData, campo: string): unknown {
  const bruto = fd.get(campo);
  if (typeof bruto !== "string" || bruto.length > TAMANHO_MAXIMO_JSON) return undefined;
  try { return JSON.parse(bruto); } catch { return undefined; }
}
