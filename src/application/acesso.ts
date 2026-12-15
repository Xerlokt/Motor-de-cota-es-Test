import type { Ator } from "@/domain/acesso";
import { AcessoNegadoError, NaoAutenticadoError } from "./errors";

export function exigirLogin(ator: Ator | null | undefined): Ator {
  if (!ator) throw new NaoAutenticadoError();
  if (!ator.ativo) throw new AcessoNegadoError("Usuário desativado");
  return ator;
}

export const podeConfigurar = (ator: Ator | null | undefined): boolean => !!ator && ator.ativo && ator.papel === "admin";

/** Configuração é só do administrador. */
export function exigirAdmin(ator: Ator | null | undefined): Ator {
  const logado = exigirLogin(ator);
  if (logado.papel !== "admin") throw new AcessoNegadoError("Só o administrador acessa a Configuração");
  return logado;
}

/** Vendedor mexe só nas negociações dele; administrador, em todas. */
export const podeVer = (ator: Ator, n: { vendedor_id: string }): boolean => ator.papel === "admin" || n.vendedor_id === ator.id;
