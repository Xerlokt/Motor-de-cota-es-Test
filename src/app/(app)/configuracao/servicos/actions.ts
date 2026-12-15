"use server";
import { executar } from "@/presentation/server/acoes";
import { container } from "@/infrastructure/container";
import { lerServico } from "@/presentation/formularios";

const DESTINO = "/configuracao/servicos";

export async function salvarServico(formData: FormData) {
  const servico = lerServico(formData);
  const novo = !formData.get("id");
  await executar(DESTINO, (ator) => container().configurar.salvar(ator, "servicos", servico, { criar: novo }), "Serviço salvo.");
}
export async function excluirServico(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "servicos", id), "Serviço excluído.");
}
