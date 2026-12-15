"use server";
import { redirect } from "next/navigation";
import type { Tabela } from "@/domain/types";
import { container } from "@/infrastructure/container";
import { slugify } from "@/presentation/formatacao";
import { lerJson } from "@/presentation/formularios";
import { atorDaAcao, comAviso, executar, mensagemDoErro } from "@/presentation/server/acoes";

const DESTINO = "/configuracao/tabelas";
export type EstadoDoEditor = { erro?: string };

export async function salvarTabela(_: EstadoDoEditor, formData: FormData): Promise<EstadoDoEditor> {
  const bruto = lerJson(formData, "tabela") as Partial<Tabela> | undefined;
  if (!bruto || typeof bruto !== "object") return { erro: "Não foi possível ler a tabela enviada." };
  const novo = !bruto.id;
  const id = novo ? slugify(`${bruto.regional ?? ""} ${bruto.nome ?? ""}`) : String(bruto.id);
  const tabela = { ...bruto, id, teto_centavos: {} } as Tabela; // o teto é recalculado pelo domínio
  try {
    await container().configurar.salvar(await atorDaAcao(), "tabelas", tabela, { criar: novo });
  } catch (e) {
    if (typeof e === "object" && e !== null && "digest" in e) throw e;
    return { erro: mensagemDoErro(e) };
  }
  redirect(comAviso(DESTINO, "ok", "Tabela salva."));
}

export async function excluirTabela(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await executar(DESTINO, (ator) => container().configurar.remover(ator, "tabelas", id), "Tabela excluída.");
}
