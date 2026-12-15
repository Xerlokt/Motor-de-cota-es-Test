import { CotacaoError } from "../errors";
import type { Tabela } from "../types";

/** R4: vigente_de ≤ data ≤ vigente_ate (ISO AAAA-MM-DD compara como texto); a mais recente vence. */
export function selectTabelaVigente(tabelas: Tabela[], regionalId: string, data: string): Tabela {
  const candidatas = tabelas
    .filter((t) => t.regional === regionalId)
    .filter((t) => t.vigente_de <= data && (t.vigente_ate === null || data <= t.vigente_ate))
    .sort((a, b) => (a.vigente_de < b.vigente_de ? 1 : a.vigente_de > b.vigente_de ? -1 : 0));
  const vencedora = candidatas[0];
  if (!vencedora) throw new CotacaoError("sem_tabela_vigente", "Não há tabela de preços vigente nessa data");
  return vencedora;
}
