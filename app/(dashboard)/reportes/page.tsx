import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAllTransactions } from "@/features/transactions/queries";
import { getUserNow } from "@/lib/utils/user-time";
import { dayParts } from "@/lib/utils/timezone";
import ReportsView from "@/components/dashboard/reports/ReportsView";

export const metadata: Metadata = {
  title: "Reportes — Inverza",
  description: "Gráficos de tus ingresos y gastos.",
};

export default async function ReportesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [transactions, now] = await Promise.all([getAllTransactions(session.user.id), getUserNow()]);

  return <ReportsView transactions={transactions} today={dayParts(now)} />;
}
