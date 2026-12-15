import type { Categoria, ListaDeVeiculos, TipoVeiculo } from "../types";
import { normalize } from "./normalizer";

export type ClassificacaoResult =
  | { status: "ok"; categoriaId: string }
  | { status: "fora"; motivo: "nao_coberto" }
  | { status: "fora"; motivo: "ano_nao_coberto"; categoriaId: string; cobreDesde: number };

export interface ClassifyInput {
  categorias: Categoria[];
  lista: ListaDeVeiculos;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  anoModelo?: number;
}

interface Candidato {
  categoria: Categoria;
  ehVersao: boolean;
  tamanhoFamilia: number;
  anoMinimo: number | null;
}

/** Ordem de vitória: versão > família mais longa > menor `desempate` (R8). */
function melhor(a: Candidato, b: Candidato): Candidato {
  if (a.ehVersao !== b.ehVersao) return a.ehVersao ? a : b;
  if (a.tamanhoFamilia !== b.tamanhoFamilia) return a.tamanhoFamilia > b.tamanhoFamilia ? a : b;
  return a.categoria.desempate <= b.categoria.desempate ? a : b;
}

export function classifyVeiculo(input: ClassifyInput): ClassificacaoResult {
  const { categorias, lista, tipo, marca, modelo, anoModelo } = input;

  // R5: o tipo diz em quais categorias o veículo pode cair; caminhão vai direto.
  const permitidas = categorias.filter((c) => c.tipo_veiculo === tipo);
  if (tipo === "caminhao") {
    const direta = permitidas[0];
    return direta ? { status: "ok", categoriaId: direta.id } : { status: "fora", motivo: "nao_coberto" };
  }

  const marcaNorm = normalize(marca);
  const modeloNorm = normalize(modelo);
  const candidatos: Candidato[] = [];

  for (const categoria of permitidas) {
    for (const entrada of lista[categoria.id] ?? []) {
      if (normalize(entrada.marca) !== marcaNorm) continue;

      if (entrada.versoes.some((v) => normalize(v) === modeloNorm)) {
        candidatos.push({ categoria, ehVersao: true, tamanhoFamilia: 0, anoMinimo: entrada.ano_minimo });
        continue;
      }
      let maior = 0;
      for (const familia of entrada.familias) {
        const f = normalize(familia);
        if (f !== "" && modeloNorm.startsWith(f) && f.length > maior) maior = f.length;
      }
      if (maior > 0) {
        candidatos.push({ categoria, ehVersao: false, tamanhoFamilia: maior, anoMinimo: entrada.ano_minimo });
      }
    }
  }

  const vencedor = candidatos.reduce<Candidato | undefined>((acc, c) => (acc ? melhor(acc, c) : c), undefined);
  if (!vencedor) return { status: "fora", motivo: "nao_coberto" };

  // R9: ano mínimo da marca na categoria; sem ano informado, não confere.
  if (vencedor.anoMinimo !== null && typeof anoModelo === "number" && Number.isFinite(anoModelo) && anoModelo > 0 && anoModelo < vencedor.anoMinimo) {
    return {
      status: "fora", motivo: "ano_nao_coberto",
      categoriaId: vencedor.categoria.id, cobreDesde: vencedor.anoMinimo,
    };
  }
  return { status: "ok", categoriaId: vencedor.categoria.id };
}
