import { CotacaoError } from "../errors";
import { applyDiscount, type Centavos } from "../money";

const CUPONS_VALIDOS = [0, 5, 10, 15];

/** R22: só 5, 10 ou 15 (ou nenhum). */
export function validarCupom(cupomPct: number | undefined): void {
  if (cupomPct !== undefined && !CUPONS_VALIDOS.includes(cupomPct)) {
    throw new CotacaoError("entrada_invalida", "Cupom deve ser 5, 10 ou 15%");
  }
}

/** R22/R24: (tabela + adicionais) × (100 − cupom) ÷ 100, meio centavo pra cima. */
export function calcularMensalidadeFinal(originalCentavos: Centavos, adicionaisCentavos: Centavos, cupomPct?: number): Centavos {
  return applyDiscount(originalCentavos + adicionaisCentavos, cupomPct ?? 0);
}
