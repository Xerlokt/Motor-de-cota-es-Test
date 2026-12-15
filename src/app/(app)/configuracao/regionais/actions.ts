"use server";
import { executar } from "@/presentation/server/acoes";
import { container } from "@/infrastructure/container";
import { lerRegional } from "@/presentation/formularios";

const DESTINO = "/configuracao/regionais";

export async function salvarRegional(formData: FormData) {
  const regional = lerRegional(formData);
  const novo = !formData.get("id");
  await executar(DESTINO, (ator) => container().configurar.salvar(ator, "regionais", regional, { criar: novo }), "Regional salva.");
}
export async function excluirRegional(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "regionais", id), "Regional excluída.");
}
