import type { getAllTransactions } from "@/features/transactions/queries";
import { getMonthOccurrences } from "@/features/transactions/recurrence";
import { addMoney, sumMoney } from "@/lib/money";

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
      existing.total = addMoney(existing.total, t.amount);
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
      if (occ.transaction.type === "INCOME") bucket.income = addMoney(bucket.income, occ.transaction.amount);
      else bucket.expense = addMoney(bucket.expense, occ.transaction.amount);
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

  const income = sumMoney(incomeBreakdown.map((c) => c.total));
  const expense = sumMoney(expenseBreakdown.map((c) => c.total));

  return {
    income,
    expense,
    balance: income - expense,
    topExpenseCategory: expenseBreakdown[0]?.name ?? null,
  };
}

export interface CategoryChange {
  categoryId: string;
  name: string;
  current: number;
  previous: number;
  diff: number;
}

/** Cambio por categoría entre dos desgloses (mes actual contra mes anterior). */
export function compareBreakdowns(
  current: CategoryBreakdownItem[],
  previous: CategoryBreakdownItem[]
): CategoryChange[] {
  const map = new Map<string, CategoryChange>();
  for (const c of current) map.set(c.categoryId, { categoryId: c.categoryId, name: c.name, current: c.total, previous: 0, diff: c.total });
  for (const p of previous) {
    const e = map.get(p.categoryId);
    if (e) {
      e.previous = p.total;
      e.diff = e.current - p.total;
    } else {
      map.set(p.categoryId, { categoryId: p.categoryId, name: p.name, current: 0, previous: p.total, diff: -p.total });
    }
  }
  return [...map.values()];
}

/** Filas de un mes para exportar (incluye las repeticiones de los recurrentes). */
export function monthExportRows(transactions: Transactions, year: number, month: number) {
  return getMonthOccurrences(transactions, year, month)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((occ) => ({
      date: occ.date.toISOString().slice(0, 10),
      type: occ.transaction.type === "INCOME" ? "Ingreso" : "Gasto",
      category: occ.transaction.category.name,
      description: occ.transaction.description ?? "",
      amount: occ.transaction.amount.toFixed(2),
      recurring: occ.transaction.isRecurring ? "Sí" : "No",
    }));
}
