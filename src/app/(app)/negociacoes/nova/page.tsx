import type { Metadata } from "next";
import { container } from "@/infrastructure/container";
import { exigirAtorNaPagina } from "@/presentation/server/sessao";
import { FormularioNegociacao } from "@/presentation/ui/formulario-negociacao";
import { criarNegociacao } from "../actions";

export const metadata: Metadata = { title: "Nova negociação" };
export const dynamic = "force-dynamic";

export default async function NovaNegociacao() {
  await exigirAtorNaPagina();
  const catalogo = await container().catalogoParaCotar.carregar();
  const ufs = [...new Set(catalogo.regionais.flatMap((r) => r.ufs))].sort();
  return (
    <>
      <div className="cabeca"><div><h1>Nova negociação</h1><p className="suave">Cliente e veículo. Em seguida você escolhe a base e vê os planos lado a lado.</p></div></div>
      <FormularioNegociacao ufs={ufs} action={criarNegociacao} />
    </>
  );
}
