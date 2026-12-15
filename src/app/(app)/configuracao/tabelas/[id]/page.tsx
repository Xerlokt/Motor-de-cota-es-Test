import { notFound } from "next/navigation";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { EditorDeTabela, type TabelaInicial } from "@/presentation/ui/editor-de-tabela";
import { salvarTabela } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditarTabela({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ator = await exigirAdminNaPagina();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = await container().configurar.listar(ator);
  const existente = id === "novo" ? undefined : c.tabelas.find((t) => t.id === id);
  if (id !== "novo" && !existente) notFound();

  const inicial: TabelaInicial = existente ?? {
    id: "", regional: "", nome: "", vigente_de: "", vigente_ate: null, adesao_padrao_centavos: 0,
    lista_de_veiculos: Object.keys(c.listas_de_veiculos)[0] ?? "", faixas: [],
  };
  return (
    <>
      <h2>{existente ? `Editar ${existente.nome}` : "Nova tabela"}</h2>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <EditorDeTabela
        inicial={inicial}
        regionais={c.regionais.map((r) => ({ id: r.id, nome: r.nome }))}
        categorias={c.categorias.map((k) => ({ id: k.id, nome: k.nome }))}
        planos={[...c.planos].sort((a, b) => a.ordem - b.ordem).map((p) => ({ id: p.id, nome: p.nome }))}
        listas={Object.keys(c.listas_de_veiculos)}
        action={salvarTabela}
        cancelar="/configuracao/tabelas"
      />
    </>
  );
}
