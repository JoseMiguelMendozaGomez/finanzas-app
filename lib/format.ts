// Formato de montos en dólares, como se escriben en Panamá: $12,870.00
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Versión corta, sin símbolo, para celdas muy estrechas (calendario en el celular): 650, 1.9K
const compactMoney = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "$12,870.00". Para negativos, quien llama antepone el signo con Math.abs. */
export function formatMoney(value: number): string {
  return money.format(value);
}

/** "650", "1.9K": para celdas estrechas; el monto completo va en el title. */
export function formatMoneyCompact(value: number): string {
  return compactMoney.format(value);
}
