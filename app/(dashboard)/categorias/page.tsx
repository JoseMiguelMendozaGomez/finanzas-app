import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAllCategoriesWithCounts, getAllTransactions } from "@/features/transactions/queries";
import { getBudgets, getMonthlyBudget } from "@/features/budgets/queries";
import { computeBudgetProgress, computeTotalBudget } from "@/features/budgets/progress";
import { getRules } from "@/features/rules/queries";
import { getUserNow } from "@/lib/utils/user-time";
import CategoriesView from "@/components/dashboard/categorias/CategoriesView";

export const metadata: Metadata = {
  title: "Categorías — Inverza",
  description: "Organiza tus transacciones por categorías personalizadas.",
};

export default async function CategoriasPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const userId = session.user.id;
  const [categories, budgets, transactions, monthlyBudget, rules] = await Promise.all([
    getAllCategoriesWithCounts(userId),
    getBudgets(userId),
    getAllTransactions(userId),
    getMonthlyBudget(userId),
    getRules(userId),
  ]);
  const now = await getUserNow();
  const progress = computeBudgetProgress(transactions, budgets, categories, now.getUTCFullYear(), now.getUTCMonth());

  return (
    <CategoriesView
      categories={categories}
      budgets={Object.fromEntries(progress.map((p) => [p.categoryId, p]))}
      totalBudget={computeTotalBudget(transactions, monthlyBudget, now.getUTCFullYear(), now.getUTCMonth())}
      rules={rules}
    />
  );
}
