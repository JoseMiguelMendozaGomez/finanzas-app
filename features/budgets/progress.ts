import { computeCategoryBreakdown } from "@/features/reports/aggregate";
import type { getAllTransactions } from "@/features/transactions/queries";
import { sumMoney } from "@/lib/money";

type Transactions = Awaited<ReturnType<typeof getAllTransactions>>;

export type BudgetStatus = "ok" | "warning" | "over";

export interface BudgetProgressItem {
  categoryId: string;
  name: string;
  icon: string | null;
  color: string | null;
  budget: number;
  spent: number;
  /** Porcentaje gastado (puede pasar de 100). */
  pct: number;
  status: BudgetStatus;
}

/** A partir de este porcentaje se avisa que el presupuesto se está acabando. */
export const BUDGET_WARNING_PCT = 80;

export function budgetStatus(pct: number): BudgetStatus {
  if (pct > 100) return "over";
  if (pct >= BUDGET_WARNING_PCT) return "warning";
  return "ok";
}

/**
 * Compara cada presupuesto con lo gastado en el mes (mismo motor que Reportes,
 * así los gastos recurrentes cuentan en cada mes que aplican). Sin Prisma: se
 * puede usar en Server y Client Components.
 */
export function computeBudgetProgress(
  transactions: Transactions,
  budgets: { categoryId: string; amount: number }[],
  categories: { id: string; name: string; icon: string | null; color: string | null }[],
  year: number,
  month: number
): BudgetProgressItem[] {
  const spentByCategory = new Map(
    computeCategoryBreakdown(transactions, "EXPENSE", year, month).map((c) => [c.categoryId, c.total])
  );
  const byId = new Map(categories.map((c) => [c.id, c]));

  return budgets
    .flatMap((b) => {
      const cat = byId.get(b.categoryId);
      if (!cat) return [];
      const spent = spentByCategory.get(b.categoryId) ?? 0;
      const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
      return [{ categoryId: b.categoryId, name: cat.name, icon: cat.icon, color: cat.color, budget: b.amount, spent, pct, status: budgetStatus(pct) }];
    })
    .sort((a, b) => b.pct - a.pct);
}

export interface TotalBudgetProgress {
  budget: number;
  spent: number;
  pct: number;
  status: BudgetStatus;
}

/** Tope total del mes contra todo lo gastado (todas las categorías). */
export function computeTotalBudget(
  transactions: Transactions,
  amount: number | null,
  year: number,
  month: number
): TotalBudgetProgress | null {
  if (!amount || amount <= 0) return null;
  const spent = sumMoney(computeCategoryBreakdown(transactions, "EXPENSE", year, month).map((c) => c.total));
  const pct = (spent / amount) * 100;
  return { budget: amount, spent, pct, status: budgetStatus(pct) };
}
