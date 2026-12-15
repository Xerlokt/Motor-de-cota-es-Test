"use server";
import { executar } from "@/presentation/server/acoes";
import { container } from "@/infrastructure/container";
import { lerBase } from "@/presentation/formularios";

const DESTINO = "/configuracao/bases";

export async function salvarBase(formData: FormData) {
  const base = lerBase(formData);
  const novo = !formData.get("id");
  await executar(DESTINO, (ator) => container().configurar.salvar(ator, "bases", base, { criar: novo }), "Base salva.");
}
export async function excluirBase(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "bases", id), "Base excluída.");
}
