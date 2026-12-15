"use server";
import { redirect } from "next/navigation";
import type { Plano } from "@/domain/types";
import { container } from "@/infrastructure/container";
import { slugify } from "@/presentation/formatacao";
import { lerJson } from "@/presentation/formularios";
import { atorDaAcao, comAviso, executar, mensagemDoErro } from "@/presentation/server/acoes";

const DESTINO = "/configuracao/planos";
export type EstadoDoEditor = { erro?: string };

/** Em erro devolve o estado (o editor mantém o que foi digitado); só no sucesso redireciona. */
export async function salvarPlano(_: EstadoDoEditor, formData: FormData): Promise<EstadoDoEditor> {
  const bruto = lerJson(formData, "plano") as Partial<Plano> | undefined;
  if (!bruto || typeof bruto !== "object") return { erro: "Não foi possível ler o plano enviado." };
  const novo = !bruto.id;
  const id = novo ? slugify(String(bruto.nome ?? "")) : String(bruto.id);
  try {
    await container().configurar.salvar(await atorDaAcao(), "planos", { ...bruto, id } as Plano, { criar: novo });
  } catch (e) {
    if (typeof e === "object" && e !== null && "digest" in e) throw e;
    return { erro: mensagemDoErro(e) };
  }
  redirect(comAviso(DESTINO, "ok", "Plano salvo."));
}

export async function excluirPlano(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "planos", id), "Plano excluído.");
}
