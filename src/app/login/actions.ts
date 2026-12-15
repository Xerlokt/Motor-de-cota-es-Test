"use server";

import { redirect } from "next/navigation";
import { caminhoSeguro } from "@/application/politica-de-rotas";
import { supabaseDoServidor } from "@/presentation/server/supabase";

export async function entrar(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  const proximo = caminhoSeguro(String(formData.get("next") ?? ""));
  const voltar = (erro: string) => redirect(`/login?erro=${encodeURIComponent(erro)}${proximo !== "/" ? `&next=${encodeURIComponent(proximo)}` : ""}`);

  if (!email || !senha || email.length > 254 || senha.length > 200) return voltar("Informe e-mail e senha.");
  const supabase = await supabaseDoServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return voltar("E-mail ou senha incorretos."); // mesma mensagem para qualquer falha: não revela se o e-mail existe
  redirect(proximo);
}

export async function sair() {
  const supabase = await supabaseDoServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
