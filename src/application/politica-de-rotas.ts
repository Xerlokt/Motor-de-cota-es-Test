import type { Ator } from "@/domain/acesso";

export type DecisaoDeAcesso =
  | { tipo: "permitir" }
  | { tipo: "redirecionar"; para: string }
  | { tipo: "negar"; status: 401 | 403 };

export interface EstadoDeSessao {
  sessao: boolean;
  ator?: Ator | null;
  /** false no proxy, que só vê a sessão; o papel e o perfil ativo são conferidos depois, perto dos dados. */
  perfilVerificado?: boolean;
}

const AREA_ADMIN = ["/configuracao", "/api/configuracao"];

/** Decodifica, junta barras repetidas, resolve `.` e `..` e põe em minúsculas. */
function normalizar(caminho: string): string {
  let p = caminho.split("?")[0]!.split("#")[0]!;
  try { p = decodeURIComponent(p); } catch { /* percent-encoding quebrado: segue com o texto original */ }
  const partes: string[] = [];
  for (const s of p.toLowerCase().split("/")) {
    if (s === "" || s === ".") continue;
    if (s === "..") partes.pop(); else partes.push(s);
  }
  return "/" + partes.join("/");
}

const dentroDe = (caminho: string, prefixo: string) => caminho === prefixo || caminho.startsWith(prefixo + "/");

/** Confere o caminho como veio (decodificado) e resolvido: um truque com `..` não tira ninguém da área de admin. */
function ehAreaAdmin(bruto: string): boolean {
  let decodificado = bruto.split("?")[0]!;
  try { decodificado = decodeURIComponent(decodificado); } catch { /* idem */ }
  const semBarrasDuplas = "/" + decodificado.toLowerCase().split("/").filter(Boolean).join("/");
  return AREA_ADMIN.some((a) => dentroDe(normalizar(bruto), a) || dentroDe(semBarrasDuplas, a));
}

/** Evita redirecionar para outro site (open redirect) ou voltar para o próprio login. */
export function caminhoSeguro(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return "/";
  if (dentroDe(normalizar(next), "/login")) return "/";
  return next;
}

/** Quem pode abrir o quê. Login e proposta pública são abertos; Configuração é só do administrador. */
export function decidirAcesso(caminho: string, estado: EstadoDeSessao): DecisaoDeAcesso {
  const rota = normalizar(caminho);
  const ehApi = dentroDe(rota, "/api");
  const verificado = estado.perfilVerificado !== false;
  const logadoAtivo = estado.sessao && verificado && !!estado.ator && estado.ator.ativo;

  if (dentroDe(rota, "/p")) return { tipo: "permitir" }; // proposta pública (token na URL)
  if (rota === "/login") return logadoAtivo ? { tipo: "redirecionar", para: "/" } : { tipo: "permitir" };

  if (!estado.sessao) {
    if (ehApi) return { tipo: "negar", status: 401 };
    return { tipo: "redirecionar", para: rota === "/" ? "/login" : `/login?next=${encodeURIComponent(rota)}` };
  }
  if (!verificado) return { tipo: "permitir" };
  if (!logadoAtivo) {
    return ehApi ? { tipo: "negar", status: 403 } : { tipo: "redirecionar", para: "/login?erro=sem-acesso" };
  }
  if (ehAreaAdmin(caminho) && estado.ator!.papel !== "admin") return { tipo: "negar", status: 403 };
  return { tipo: "permitir" };
}
