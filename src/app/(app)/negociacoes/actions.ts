"use server";
import { redirect } from "next/navigation";
import { container } from "@/infrastructure/container";
import { lerAjustes, lerNovaNegociacao } from "@/presentation/formularios";
import { atorDaAcao, comAviso, mensagemDoErro } from "@/presentation/server/acoes";
import type { Etapa } from "@/domain/negociacao";

const ehRedirect = (e: unknown) => typeof e === "object" && e !== null && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
export type EstadoDoFormulario = { erro?: string };

export async function criarNegociacao(_: EstadoDoFormulario, fd: FormData): Promise<EstadoDoFormulario> {
  let id: string;
  try {
    id = (await container().negociacoes.criar(await atorDaAcao(), lerNovaNegociacao(fd))).id;
  } catch (e) {
    if (ehRedirect(e)) throw e;
    return { erro: mensagemDoErro(e) };
  }
  redirect(comAviso(`/negociacoes/${id}`, "ok", "Negociação criada. Escolha a base e veja os planos."));
}

export async function gerarCotacao(fd: FormData) {
  const id = String(fd.get("negociacao") ?? "");
  const volta = `/negociacoes/${encodeURIComponent(id)}`;
  let destino: string;
  try {
    const r = await container().cotar.gerar(await atorDaAcao(), id, lerAjustes(fd));
    destino = r.ok
      ? comAviso(volta, "ok", `Cotação nº ${r.cotacao.numero} gerada.`)
      : comAviso(volta, "erro", r.erro.message);
  } catch (e) {
    if (ehRedirect(e)) throw e;
    destino = comAviso(volta, "erro", mensagemDoErro(e));
  }
  redirect(destino);
}

export async function moverEtapa(fd: FormData) {
  const id = String(fd.get("negociacao") ?? "");
  const volta = String(fd.get("volta") ?? "") === "funil" ? "/negociacoes" : `/negociacoes/${encodeURIComponent(id)}`;
  let destino: string;
  try {
    await container().negociacoes.mover(await atorDaAcao(), id, String(fd.get("etapa") ?? "") as Etapa, String(fd.get("motivo") ?? ""));
    destino = comAviso(volta, "ok", "Etapa atualizada.");
  } catch (e) {
    if (ehRedirect(e)) throw e;
    destino = comAviso(volta, "erro", mensagemDoErro(e));
  }
  redirect(destino);
}
