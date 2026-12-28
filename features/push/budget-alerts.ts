import { prisma } from "@/lib/prisma/client";
import { getAllTransactions } from "@/features/transactions/queries";
import { getBudgets, getMonthlyBudget } from "@/features/budgets/queries";
import { computeBudgetProgress, computeTotalBudget } from "@/features/budgets/progress";
import { claimNotification } from "@/lib/push/log";
import { sendToUser } from "@/lib/push/send";
import { localToday, monthKey, selectBudgetAlerts } from "./schedule";

/**
 * Después de anotar un gasto: avisa si un presupuesto (o el tope del mes) pasó el 80% o el 100%.
 * Una vez por mes y nivel. Nunca lanza (corre después de responder, con after()).
 */
export async function checkBudgetAlerts(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pushBudgets: true, timeZone: true, _count: { select: { pushSubscriptions: true } } },
    });
    if (!user?.pushBudgets || user._count.pushSubscriptions === 0) return;

    const budgets = await getBudgets(userId);
    const monthly = await getMonthlyBudget(userId);
    if (budgets.length === 0 && !monthly) return;

    const today = localToday(new Date(), user.timeZone);
    const transactions = await getAllTransactions(userId);
    const categories = await prisma.category.findMany({
      where: { userId, type: "EXPENSE" },
      select: { id: true, name: true, icon: true, color: true },
    });
    const items = computeBudgetProgress(transactions, budgets, categories, today.year, today.month).map((b) => ({
      refId: b.categoryId,
      name: b.name,
      pct: b.pct,
    }));
    const total = computeTotalBudget(transactions, monthly, today.year, today.month);
    if (total) items.push({ refId: "total", name: "", pct: total.pct });

    const month = monthKey(today);
    for (const alert of selectBudgetAlerts(items)) {
      // Al llegar directo al 100 también se marca el 80, para no mandarlo después.
      if (alert.level === 100) await claimNotification(userId, "budget-80", alert.refId, month);
      if (await claimNotification(userId, `budget-${alert.level}`, alert.refId, month)) {
        await sendToUser(userId, alert.payload, "budgets");
      }
    }
  } catch (e) {
    console.error(`[push] avisos de presupuesto: ${e instanceof Error ? e.name : "error"}`);
  }
}
