"use server";
import { executar } from "@/presentation/server/acoes";
import { container } from "@/infrastructure/container";
import { lerAdicional } from "@/presentation/formularios";

const DESTINO = "/configuracao/adicionais";

export async function salvarAdicional(formData: FormData) {
  const adicional = lerAdicional(formData);
  const novo = !formData.get("id");
  await executar(DESTINO, (ator) => container().configurar.salvar(ator, "adicionais", adicional, { criar: novo }), "Adicional salvo.");
}
export async function excluirAdicional(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "adicionais", id), "Adicional excluído.");
}
