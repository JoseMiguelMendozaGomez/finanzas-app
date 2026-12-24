import { getMonthOccurrences, isHiddenRecurrenceTemplate } from "@/features/transactions/recurrence";
import { computeCategoryBreakdown } from "@/features/reports/aggregate";
import { addMonths, daysInMonth } from "@/lib/utils/dates";
import type { getAllTransactions } from "@/features/transactions/queries";
import { addMoney } from "@/lib/money";

type Transactions = Awaited<ReturnType<typeof getAllTransactions>>;

export interface MonthToDate {
  income: number;
  expense: number;
}

/**
 * Ingresos y gastos de un mes hasta el día `day` incluido (recurrentes proyectados
 * incluidos). Sirve para comparar "lo que llevas este mes" con el mes pasado a la
 * misma altura, en vez de contra el mes pasado completo.
 */
export function monthToDate(transactions: Transactions, year: number, month: number, day: number): MonthToDate {
  const limit = Math.min(day, daysInMonth(year, month));
  const totals = { income: 0, expense: 0 };
  for (const occ of getMonthOccurrences(transactions, year, month)) {
    if (occ.date.getUTCDate() > limit) continue;
    if (occ.transaction.type === "INCOME") totals.income = addMoney(totals.income, occ.transaction.amount);
    else totals.expense = addMoney(totals.expense, occ.transaction.amount);
  }
  return totals;
}

/** Variación porcentual; null si no hay base para comparar. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export interface DashboardOverviewData {
  year: number;
  month: number;
  /** Día de hoy (en la zona horaria de la persona). */
  day: number;
  current: MonthToDate;
  previous: MonthToDate;
  expenseChangePct: number | null;
  topExpense: { name: string; total: number } | null;
  recent: {
    id: string;
    type: "INCOME" | "EXPENSE";
    amount: number;
    description: string | null;
    date: string;
    categoryName: string;
    categoryIcon: string | null;
    categoryColor: string | null;
  }[];
  hasAnyTransaction: boolean;
}

/** Todo lo que el inicio necesita del historial de movimientos, ya calculado. */
export function buildOverview(transactions: Transactions, today: Date = new Date()): DashboardOverviewData {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const day = today.getUTCDate();
  const prev = addMonths(year, month, -1);

  const current = monthToDate(transactions, year, month, day);
  const previous = monthToDate(transactions, prev.year, prev.month, day);
  const breakdown = computeCategoryBreakdown(transactions, "EXPENSE", year, month);

  const endOfToday = Date.UTC(year, month, day, 23, 59, 59);
  const recent = transactions
    .filter((t) => !isHiddenRecurrenceTemplate(t) && new Date(t.date).getTime() <= endOfToday)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      description: t.description,
      date: new Date(t.date).toISOString(),
      categoryName: t.category.name,
      categoryIcon: t.category.icon,
      categoryColor: t.category.color,
    }));

  return {
    year,
    month,
    day,
    current,
    previous,
    expenseChangePct: percentChange(current.expense, previous.expense),
    topExpense: breakdown[0] ? { name: breakdown[0].name, total: breakdown[0].total } : null,
    recent,
    hasAnyTransaction: transactions.length > 0,
  };
}
