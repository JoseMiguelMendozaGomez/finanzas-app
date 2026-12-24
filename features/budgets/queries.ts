import { prisma } from "@/lib/prisma/client";

/** Presupuestos del usuario, con el monto como number (Decimal no cruza a Client Components). */
export async function getBudgets(userId: string) {
  const budgets = await prisma.budget.findMany({
    where: { userId },
    select: { categoryId: true, amount: true },
  });
  return budgets.map((b) => ({ categoryId: b.categoryId, amount: b.amount.toNumber() }));
}

export type BudgetItem = Awaited<ReturnType<typeof getBudgets>>[number];

/** Tope total de gasto del mes, o null si no hay. */
export async function getMonthlyBudget(userId: string): Promise<number | null> {
  const row = await prisma.monthlyBudget.findUnique({ where: { userId } });
  return row?.amount.toNumber() ?? null;
}
