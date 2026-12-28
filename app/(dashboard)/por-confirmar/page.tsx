import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
import { auth } from "@/lib/auth/config";
import { getPendingExpenses } from "@/features/capture/queries";
import { getCategories } from "@/features/transactions/queries";
import { getWallets } from "@/features/wallets/queries";
import PendingInbox from "@/components/dashboard/capture/PendingInbox";

export const metadata: Metadata = {
  title: "Por confirmar — Inverza",
  description: "Gastos que llegaron solos desde Apple Pay o el correo del banco.",
};

export default async function PendingPage() {
  if (!CAPTURE_ENABLED) notFound();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const [items, { categories, suggestions }, wallets] = await Promise.all([
    getPendingExpenses(userId),
    getCategories(userId, "EXPENSE"),
    getWallets(userId),
  ]);

  return (
    <PendingInbox
      initialItems={items}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      suggestions={suggestions.map((s) => s.name)}
      wallets={wallets.filter((w) => !w.archived).map((w) => ({ id: w.id, name: w.name }))}
    />
  );
}
