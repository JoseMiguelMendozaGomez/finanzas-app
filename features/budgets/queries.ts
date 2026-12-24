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
