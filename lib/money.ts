// Sumas de dinero exactas al centavo. Los montos llegan de la base como números de punto
// flotante (Decimal → number) y 0.1 + 0.2 da 0.30000000000000004: un presupuesto justo en
// el tope saldría como "te pasaste". Se suma en centavos enteros y se vuelve a dólares.

export const toCents = (value: number) => Math.round(value * 100);
export const fromCents = (cents: number) => cents / 100;

/** a + b, exacto al centavo. */
export function addMoney(a: number, b: number): number {
  return fromCents(toCents(a) + toCents(b));
}

/** Suma exacta de una lista de montos. */
export function sumMoney(values: Iterable<number>): number {
  let cents = 0;
  for (const v of values) cents += toCents(v);
  return fromCents(cents);
}

/** Redondea a centavos (para resultados de restas o porcentajes de montos). */
export const roundMoney = (value: number) => fromCents(toCents(value));
