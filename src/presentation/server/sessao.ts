import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Ator } from "@/domain/acesso";
import { container } from "@/infrastructure/container";
import { supabaseDoServidor } from "./supabase";

/** Usuário do login, confirmado no servidor do Supabase (não só pelo cookie). */
export const usuarioLogado = cache(async () => {
  const supabase = await supabaseDoServidor();
  const { data, error } = await supabase.auth.getUser();
  return error || !data.user ? null : { id: data.user.id, email: data.user.email ?? "" };
});

/** Ator = login + perfil (papel, ativo). Sem perfil, ninguém age. */
export const atorAtual = cache(async (): Promise<Ator | null> => {
  const u = await usuarioLogado();
  return u ? container().resolverAtor.execute(u.id) : null;
});

/** Para páginas: manda para o login se não houver sessão ou perfil ativo. */
export async function exigirAtorNaPagina(): Promise<Ator> {
  const u = await usuarioLogado();
  if (!u) redirect("/login");
  const ator = await atorAtual();
  if (!ator || !ator.ativo) redirect("/login?erro=sem-acesso");
  return ator;
}

/** Para páginas da Configuração: vendedor volta ao início com aviso. */
export async function exigirAdminNaPagina(): Promise<Ator> {
  const ator = await exigirAtorNaPagina();
  if (ator.papel !== "admin") redirect("/?erro=" + encodeURIComponent("Só o administrador acessa a Configuração."));
  return ator;
}
