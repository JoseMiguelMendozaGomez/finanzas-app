import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAllTransactions } from "@/features/transactions/queries";
import { getReminders } from "@/features/reminders/queries";
import { getUserNow } from "@/lib/utils/user-time";
import { dayParts } from "@/lib/utils/timezone";
import ResumenView from "@/components/dashboard/resumen/ResumenView";

export const metadata: Metadata = {
  title: "Resumen — Inverza",
  description: "Calendario de ingresos y gastos con balance del mes.",
};

export default async function ResumenPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [transactions, reminders, now] = await Promise.all([getAllTransactions(session.user.id), getReminders(session.user.id), getUserNow()]);

  return (
    <ResumenView
      today={dayParts(now)}
      transactions={transactions}
      reminders={reminders.filter((r) => r.status === "PENDING").map((r) => ({ id: r.id, title: r.title, dueDate: r.dueDate }))}
    />
  );
}
