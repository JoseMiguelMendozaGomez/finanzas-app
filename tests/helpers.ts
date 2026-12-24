import type { TransactionItem } from "@/features/transactions/recurrence";

// Movimientos de prueba con la misma forma que devuelve getAllTransactions.
let n = 0;
export function tx(p: {
  type?: "INCOME" | "EXPENSE";
  amount: number;
  date: string; // AAAA-MM-DD
  categoryId?: string;
  walletId?: string | null;
  recurring?: "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "ANNUAL";
  excluded?: string[];
}) {
  const categoryId = p.categoryId ?? "comida";
  return {
    id: `t${++n}`,
    type: p.type ?? "EXPENSE",
    amount: p.amount,
    description: null,
    notes: null,
    date: new Date(`${p.date}T00:00:00Z`),
    isRecurring: Boolean(p.recurring),
    recurrenceFrequency: p.recurring ?? null,
    excludedDates: (p.excluded ?? []).map((d) => new Date(`${d}T00:00:00Z`)),
    walletId: p.walletId ?? null,
    category: { id: categoryId, name: categoryId, color: null, icon: null, type: p.type ?? "EXPENSE" },
    categoryId,
  } as unknown as TransactionItem;
}
/** "Hoy" a mediodía UTC de esa fecha (formato de lib/utils/timezone). */
export const day = (d: string) => new Date(`${d}T12:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
