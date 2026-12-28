import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import DashboardHome from "@/components/dashboard/DashboardHome";
import {
  getAllTransactions,
  getCategories,
  getTransactionsByType,
  getTransactionTotal,
} from "@/features/transactions/queries";
import { getGoals } from "@/features/goals/queries";
import { getReminders } from "@/features/reminders/queries";
import { getProfile } from "@/features/profile/queries";
import { getBudgets, getMonthlyBudget } from "@/features/budgets/queries";
import { computeBudgetProgress, computeTotalBudget } from "@/features/budgets/progress";
import { computeAchievements } from "@/features/achievements/compute";
import { computeCardStatus, computeWalletBalances, netWorth } from "@/features/wallets/balances";
import { buildOverview } from "@/features/dashboard/overview";
import { getUserNow } from "@/lib/utils/user-time";
import { getTransfers, getWallets } from "@/features/wallets/queries";
import { getRules } from "@/features/rules/queries";
import { countPendingExpenses } from "@/features/capture/queries";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";

export const metadata: Metadata = {
  title: "Dashboard — Inverza",
  description: "Panel principal de tu gestión financiera personal.",
};

const VIEWS = { gasto: "expense", ingreso: "income" } as const;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  const { vista } = await searchParams;
  const view = VIEWS[vista as keyof typeof VIEWS];

  // Registro de ingresos o gastos: solo lo que ese formulario necesita.
  if (view) {
    const type = view === "income" ? "INCOME" : "EXPENSE";
    const [categories, transactions, total, wallets, rules] = await Promise.all([
      getCategories(userId, type),
      getTransactionsByType(userId, type),
      getTransactionTotal(userId, type),
      getWallets(userId),
      getRules(userId),
    ]);
    return (
      <DashboardHome
        view={view}
        categories={categories}
        transactions={transactions}
        total={total}
        wallets={wallets.filter((w) => !w.archived)}
        rules={rules.filter((r) => r.categoryType === type)}
      />
    );
  }

  const [transactions, incomeTotal, expenseTotal, goals, reminders, budgets, expenseCategories, profile, monthlyBudget, wallets, transfers, pendingCount] =
    await Promise.all([
      getAllTransactions(userId),
      getTransactionTotal(userId, "INCOME"),
      getTransactionTotal(userId, "EXPENSE"),
      getGoals(userId),
      getReminders(userId),
      getBudgets(userId),
      getCategories(userId, "EXPENSE"),
      getProfile(userId),
      getMonthlyBudget(userId),
      getWallets(userId),
      getTransfers(userId),
      CAPTURE_ENABLED ? countPendingExpenses(userId) : 0,
    ]);

  const now = await getUserNow(); // en la zona horaria de la persona
  const overview = buildOverview(transactions, now);
  const budgetProgress = computeBudgetProgress(
    transactions,
    budgets,
    expenseCategories.categories,
    now.getUTCFullYear(),
    now.getUTCMonth()
  );

  const activeWallets = wallets.filter((w) => !w.archived);
  const balances = computeWalletBalances(wallets, transactions, transfers, now);
  const cardDue = activeWallets
    .filter((w) => w.kind === "CREDIT_CARD")
    .map((w) => ({ w, s: computeCardStatus(w, balances.get(w.id) ?? 0, transactions, transfers, now) }))
    .filter(({ s }) => s.toPay > 0 && s.cycle)
    .sort((a, b) => a.s.cycle!.paymentDue.getTime() - b.s.cycle!.paymentDue.getTime())[0];

  return (
    <DashboardHome
      view="overview"
      overview={{
        data: overview,
        allTimeBalance: incomeTotal - expenseTotal,
        budgets: budgetProgress,
        totalBudget: computeTotalBudget(transactions, monthlyBudget, now.getUTCFullYear(), now.getUTCMonth()),
        wallets: activeWallets.length
          ? {
              netWorth: netWorth(wallets, balances),
              items: activeWallets.map((w) => ({ id: w.id, name: w.name, kind: w.kind, balance: balances.get(w.id) ?? 0 })),
              cardDue: cardDue ? { name: cardDue.w.name, toPay: cardDue.s.toPay, due: cardDue.s.cycle!.paymentDue.toISOString() } : null,
            }
          : null,
        achievements: computeAchievements({
          transactions,
          goals,
          monthlyBudget,
          categoryBudgets: budgets,
          walletCount: wallets.length,
          now,
        }),
        // Metas sin completar primero, las más cerca de lograrse arriba.
        goals: goals
          .map((g) => ({ id: g.id, name: g.name, targetAmount: g.targetAmount, currentAmount: g.currentAmount }))
          .sort((a, b) => {
            const done = (g: typeof a) => g.currentAmount >= g.targetAmount;
            return Number(done(a)) - Number(done(b)) || b.currentAmount / b.targetAmount - a.currentAmount / a.targetAmount;
          })
          .slice(0, 3),
        reminders: reminders
          .filter((r) => r.status === "PENDING")
          .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
          .slice(0, 3)
          .map((r) => ({ id: r.id, title: r.title, dueDate: r.dueDate.toISOString(), status: r.status })),
        userName: profile?.name ?? null,
        pendingCount,
        onboarding: {
          hasExpense: transactions.some((t) => t.type === "EXPENSE"),
          hasIncome: transactions.some((t) => t.type === "INCOME"),
          hasWallet: wallets.length > 0,
          hasBudget: budgets.length > 0 || monthlyBudget != null,
          hasReminder: reminders.length > 0,
        },
      }}
    />
  );
}
