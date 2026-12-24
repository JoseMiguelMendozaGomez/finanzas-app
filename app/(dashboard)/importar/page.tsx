import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAllTransactions } from "@/features/transactions/queries";
import { getWallets } from "@/features/wallets/queries";
import { getRules } from "@/features/rules/queries";
import { prisma } from "@/lib/prisma/client";
import { duplicateKey } from "@/features/import/parse";
import ImportView from "@/components/dashboard/import/ImportView";

export const metadata: Metadata = {
  title: "Importar movimientos — Inverza",
  description: "Sube el archivo CSV de tu banco.",
};

export default async function ImportarPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  const [transactions, wallets, rules, categories] = await Promise.all([
    getAllTransactions(userId),
    getWallets(userId),
    getRules(userId),
    prisma.category.findMany({ where: { userId }, select: { id: true, name: true, type: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <ImportView
      categories={categories}
      wallets={wallets.filter((w) => !w.archived)}
      rules={rules}
      existingKeys={transactions.map((t) => duplicateKey(new Date(t.date).toISOString().slice(0, 10), t.amount, t.type))}
    />
  );
}
