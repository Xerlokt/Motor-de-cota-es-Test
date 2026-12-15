import "server-only";
import { redirect } from "next/navigation";
import { AcessoNegadoError, ConfigInvalidaError, NaoAutenticadoError } from "@/application/errors";
import type { Ator } from "@/domain/acesso";
import { atorAtual } from "./sessao";

/** Mensagem segura para mostrar: erros de validação e de acesso são nossos; o resto vira texto genérico. */
export function mensagemDoErro(e: unknown): string {
  if (e instanceof ConfigInvalidaError) return e.problemas.map((p) => p.mensagem).join(" · ");
  if (e instanceof AcessoNegadoError || e instanceof NaoAutenticadoError) return e.message;
  console.error("[acao] erro inesperado:", e);
  return "Algo deu errado. Tente novamente.";
}

export const comAviso = (destino: string, chave: "ok" | "erro", texto: string) =>
  `${destino}${destino.includes("?") ? "&" : "?"}${chave}=${encodeURIComponent(texto)}`;

/** Quem age numa Server Action. Sem login volta ao login; o caso de uso ainda confere o papel. */
export async function atorDaAcao(): Promise<Ator> {
  const ator = await atorAtual();
  if (!ator) redirect("/login");
  return ator;
}

/** Roda a operação e volta para `destino` com aviso de sucesso ou de erro (redirect fica fora do try). */
export async function executar(destino: string, operacao: (ator: Ator) => Promise<unknown>, mensagemOk: string, destinoOk = destino): Promise<never> {
  let erro: string | null = null;
  try {
    await operacao(await atorDaAcao());
  } catch (e) {
    if (isRedirectError(e)) throw e;
    erro = mensagemDoErro(e);
  }
  redirect(erro ? comAviso(destino, "erro", erro) : comAviso(destinoOk, "ok", mensagemOk));
}

function isRedirectError(e: unknown): boolean {
  return typeof e === "object" && e !== null && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}
