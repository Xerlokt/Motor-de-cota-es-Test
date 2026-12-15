import { notFound } from "next/navigation";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { EditorDePlano, type PlanoInicial } from "@/presentation/ui/editor-de-plano";
import { salvarPlano } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditarPlano({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ator = await exigirAdminNaPagina();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = await container().configurar.listar(ator);

  const existente = id === "novo" ? undefined : c.planos.find((p) => p.id === id);
  if (id !== "novo" && !existente) notFound();

  const inicial: PlanoInicial = existente
    ? { ...existente, id: existente.id }
    : { id: "", nome: "", descricao: "", tipo_veiculo: [...new Set(c.categorias.map((k) => k.tipo_veiculo))][0] ?? "", ordem: Math.max(0, ...c.planos.map((p) => p.ordem)) + 10, regionais: [], composicao: {} };

  return (
    <>
      <h2>{existente ? `Editar plano ${existente.nome}` : "Novo plano"}</h2>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <EditorDePlano
        inicial={inicial}
        regionais={c.regionais.map((r) => ({ id: r.id, nome: r.nome }))}
        servicos={c.servicos.map((s) => ({ id: s.id, nome: s.nome }))}
        adicionais={c.adicionais.map((a) => ({ id: a.id, nome: a.nome }))}
        tipos={[...new Set(c.categorias.map((k) => k.tipo_veiculo))]}
        action={salvarPlano}
        cancelar="/configuracao/planos"
      />
    </>
  );
}
