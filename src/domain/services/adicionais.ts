import { CotacaoError } from "../errors";
import type { Centavos } from "../money";
import type { Adicional, Composicao } from "../types";

export interface AdicionalResolvido { id: string; nome: string; preco_centavos: Centavos }
export interface AdicionaisResult {
  oferecidos: AdicionalResolvido[];
  marcados: AdicionalResolvido[];
  totalCentavos: Centavos;
}

/** R19–R21: oferecidos vêm da composição (com o preço dela); marcados fora dela são ignorados. */
export function resolveAdicionais(composicao: Composicao, catalogo: Adicional[], marcadosIds: string[]): AdicionaisResult {
  const porId = new Map(catalogo.map((a) => [a.id, a]));
  const oferecidos: AdicionalResolvido[] = composicao.adicionais.map((a) => ({
    id: a.adicional, nome: porId.get(a.adicional)?.nome ?? a.adicional, preco_centavos: a.preco_centavos,
  }));

  const pedidos = new Set(marcadosIds);
  const marcados = oferecidos.filter((o) => pedidos.has(o.id));

  for (const a of marcados) {
    for (const b of marcados) {
      if (a.id !== b.id && porId.get(a.id)?.conflita_com.includes(b.id)) {
        throw new CotacaoError("adicionais_conflitantes", `"${a.nome}" não pode ser combinado com "${b.nome}"`);
      }
    }
  }
  return { oferecidos, marcados, totalCentavos: marcados.reduce((s, m) => s + m.preco_centavos, 0) };
}
