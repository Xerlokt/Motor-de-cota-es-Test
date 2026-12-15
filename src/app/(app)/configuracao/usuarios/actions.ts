"use server";
import { executar } from "@/presentation/server/acoes";
import { container } from "@/infrastructure/container";
import type { Papel } from "@/domain/acesso";

const DESTINO = "/configuracao/usuarios";
const campo = (fd: FormData, nome: string) => String(fd.get(nome) ?? "").trim();

export async function criarUsuario(formData: FormData) {
  const dados = {
    nome: campo(formData, "nome"), email: campo(formData, "email"),
    senha: String(formData.get("senha") ?? ""), papel: campo(formData, "papel") as Papel,
    whatsapp: campo(formData, "whatsapp").replace(/\D/g, "") || undefined,
  };
  await executar(DESTINO, (ator) => container().usuarios.criar(ator, dados), `Usuário ${dados.nome} criado.`);
}

export async function alterarUsuario(formData: FormData) {
  const id = campo(formData, "id");
  const patch = {
    nome: campo(formData, "nome"), papel: campo(formData, "papel") as Papel,
    ativo: formData.has("ativo"), whatsapp: campo(formData, "whatsapp").replace(/\D/g, ""),
  };
  await executar(`${DESTINO}?editar=${encodeURIComponent(id)}`, (ator) => container().usuarios.alterar(ator, id, patch), "Usuário atualizado.", DESTINO);
}
