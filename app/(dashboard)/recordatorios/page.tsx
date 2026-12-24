import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getReminders } from "@/features/reminders/queries";
import { getUserNow } from "@/lib/utils/user-time";
import { dayParts } from "@/lib/utils/timezone";
import RemindersView from "@/components/dashboard/reminders/RemindersView";

export const metadata: Metadata = {
  title: "Recordatorios — Inverza",
  description: "Gestiona tus recordatorios de pago y fechas importantes.",
};

export default async function RecordatoriosPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [reminders, now] = await Promise.all([getReminders(session.user.id), getUserNow()]);

  return <RemindersView reminders={reminders} today={dayParts(now)} />;
}
