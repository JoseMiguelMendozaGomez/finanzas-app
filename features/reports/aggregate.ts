import type { getAllTransactions } from "@/features/transactions/queries";
import { getMonthOccurrences } from "@/features/transactions/recurrence";

type Transactions = Awaited<ReturnType<typeof getAllTransactions>>;
type TxType = "INCOME" | "EXPENSE";

export const MONTH_NAMES_SHORT = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string | null;
  icon: string | null;
  total: number;
}

/**
 * Usa el mismo motor de proyección que el calendario de Resumen — así una
 * transacción recurrente ("sueldo mensual") aparece en Reportes todos los
 * meses en que efectivamente aplica, no solo en el mes en que se creó.
 */
export function computeCategoryBreakdown(
  transactions: Transactions,
  type: TxType,
  year: number,
  month: number
): CategoryBreakdownItem[] {
  const totals = new Map<string, CategoryBreakdownItem>();

  for (const occ of getMonthOccurrences(transactions, year, month)) {
    const t = occ.transaction;
    if (t.type !== type) continue;
    const existing = totals.get(t.category.id);
    if (existing) {
      existing.total += t.amount;
    } else {
      totals.set(t.category.id, {
        categoryId: t.category.id,
        name: t.category.name,
        color: t.category.color,
        icon: t.category.icon,
        total: t.amount,
      });
    }
  }

  return [...totals.values()].sort((a, b) => b.total - a.total);
}

export interface MonthlyTrendItem {
  year: number;
  month: number;
  label: string;
  income: number;
  expense: number;
}

export function computeMonthlyTrend(
  transactions: Transactions,
  year: number,
  month: number,
  monthsBack = 6
): MonthlyTrendItem[] {
  const buckets: MonthlyTrendItem[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - i, 1));
    buckets.push({
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      label: MONTH_NAMES_SHORT[d.getUTCMonth()],
      income: 0,
      expense: 0,
    });
  }

  for (const bucket of buckets) {
    for (const occ of getMonthOccurrences(transactions, bucket.year, bucket.month)) {
      if (occ.transaction.type === "INCOME") bucket.income += occ.transaction.amount;
      else bucket.expense += occ.transaction.amount;
    }
  }

  return buckets;
}

export interface ReportSummary {
  income: number;
  expense: number;
  balance: number;
  topExpenseCategory: string | null;
}

export function computeReportSummary(
  transactions: Transactions,
  year: number,
  month: number
): ReportSummary {
  const incomeBreakdown = computeCategoryBreakdown(
    transactions,
    "INCOME",
    year,
    month
  );
  const expenseBreakdown = computeCategoryBreakdown(
    transactions,
    "EXPENSE",
    year,
    month
  );

  const income = incomeBreakdown.reduce((sum, c) => sum + c.total, 0);
  const expense = expenseBreakdown.reduce((sum, c) => sum + c.total, 0);

  return {
    income,
    expense,
    balance: income - expense,
    topExpenseCategory: expenseBreakdown[0]?.name ?? null,
  };
}
