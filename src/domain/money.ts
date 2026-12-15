/** Dinheiro é sempre inteiro, em centavos. Toda divisão arredonda meio centavo pra cima (R17). */
export type Centavos = number;

export function divRoundHalfUp(numerador: number, denominador: number): number {
  return Math.floor((2 * numerador + denominador) / (2 * denominador));
}

/** `bps` = centésimos de por cento (700 = 7%). */
export function percentOf(valor: Centavos, bps: number): Centavos {
  return divRoundHalfUp(valor * bps, 10_000);
}

/** Aplica desconto percentual: valor × (100 − pct) ÷ 100. */
export function applyDiscount(valor: Centavos, pct: number): Centavos {
  return divRoundHalfUp(valor * (100 - pct), 100);
}

/** Formata centavos como "R$ 1.234,56" (só para mensagens ao vendedor). */
export function formatBRL(centavos: Centavos): string {
  const reais = Math.floor(centavos / 100);
  const resto = String(centavos % 100).padStart(2, "0");
  return `R$ ${String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${resto}`;
}
