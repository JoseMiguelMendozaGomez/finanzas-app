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
import { getBudgets } from "@/features/budgets/queries";
import { computeBudgetProgress } from "@/features/budgets/progress";
import { buildOverview } from "@/features/dashboard/overview";
import { getWallets } from "@/features/wallets/queries";
import { getRules } from "@/features/rules/queries";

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

  const [transactions, incomeTotal, expenseTotal, goals, reminders, budgets, expenseCategories, profile] =
    await Promise.all([
      getAllTransactions(userId),
      getTransactionTotal(userId, "INCOME"),
      getTransactionTotal(userId, "EXPENSE"),
      getGoals(userId),
      getReminders(userId),
      getBudgets(userId),
      getCategories(userId, "EXPENSE"),
      getProfile(userId),
    ]);

  const now = new Date();
  const overview = buildOverview(transactions, now);
  const budgetProgress = computeBudgetProgress(
    transactions,
    budgets,
    expenseCategories.categories,
    now.getFullYear(),
    now.getMonth()
  );

  return (
    <DashboardHome
      view="overview"
      overview={{
        data: overview,
        allTimeBalance: incomeTotal - expenseTotal,
        budgets: budgetProgress,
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
      }}
    />
  );
}
