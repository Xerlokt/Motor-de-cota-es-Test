import { NextResponse, type NextRequest } from "next/server";
import { FipeIndisponivelError } from "@/application/ports/fipe-gateway";
import { container } from "@/infrastructure/container";
import { atorAtual } from "@/presentation/server/sessao";

const TIPOS = ["carro", "moto", "caminhao"] as const;

/** Consulta à FIPE para o formulário (marcas → modelos → anos → valor). Só para quem está logado. */
export async function GET(req: NextRequest) {
  const ator = await atorAtual();
  if (!ator?.ativo) return NextResponse.json({ erro: "Faça login" }, { status: 401 });

  const p = req.nextUrl.searchParams;
  const tipo = p.get("tipo") as (typeof TIPOS)[number];
  if (!TIPOS.includes(tipo)) return NextResponse.json({ erro: "Tipo inválido" }, { status: 400 });
  const marca = p.get("marca"), modelo = p.get("modelo"), ano = p.get("ano");
  const fipe = container().fipe;
  try {
    if (!marca) return NextResponse.json({ itens: await fipe.marcas(tipo) });
    if (!modelo) return NextResponse.json({ itens: await fipe.modelos(tipo, marca) });
    if (!ano) return NextResponse.json({ itens: await fipe.anos(tipo, marca, modelo) });
    return NextResponse.json({ valor: await fipe.valor(tipo, marca, modelo, ano) });
  } catch (e) {
    const msg = e instanceof FipeIndisponivelError ? e.message : "Não foi possível consultar a FIPE. Digite os dados à mão.";
    return NextResponse.json({ erro: msg }, { status: 502 });
  }
}
