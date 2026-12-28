import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getQuickAddData } from "@/features/quick/queries";
import QuickAdd from "@/components/dashboard/quick/QuickAdd";

export const metadata: Metadata = {
  title: "Anotar rápido — Inverza",
  description: "Anota un gasto en uno o dos toques.",
};

export default async function QuickAddPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  const data = await getQuickAddData(userId);
  return <QuickAdd {...data} />;
}
