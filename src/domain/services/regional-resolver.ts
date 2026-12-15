import { CotacaoError } from "../errors";
import type { Base, Regional } from "../types";

/** R1–R3: descobre a regional pela UF e confere se a base a atende. */
export function resolveRegional(
  regionais: Regional[], bases: Base[], baseId: string, uf: string | undefined,
): string {
  const base = bases.find((b) => b.id === baseId);
  if (!base) throw new CotacaoError("base_inexistente", "Base não encontrada");

  const ufNorm = (uf ?? "").trim().toUpperCase();
  let regionalId: string;

  if (ufNorm === "") {
    if (base.regionais.length !== 1) {
      throw new CotacaoError("uf_obrigatoria", "Escolha o estado de circulação");
    }
    regionalId = base.regionais[0]!;
  } else {
    const regional = regionais.find((r) => r.ufs.includes(ufNorm));
    if (!regional) throw new CotacaoError("uf_sem_regional", `Estado ${ufNorm} não pertence a nenhuma regional`);
    regionalId = regional.id;
  }

  if (!base.regionais.includes(regionalId)) {
    throw new CotacaoError("regional_fora_da_base", "A base não atende essa regional");
  }
  return regionalId;
}
