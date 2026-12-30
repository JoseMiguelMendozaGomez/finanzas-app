import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { getAccess } from "@/lib/billing/access";
import { PageHeader } from "@/components/ui";
import CancelFlow from "@/components/billing/CancelFlow";

export const metadata: Metadata = { title: "Cancelar suscripción — Inverza" };

function daysSince(d: Date) {
  return Math.max(1, Math.round((Date.now() - d.getTime()) / 86_400_000));
}

export default async function CancelarPage() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect("/login");
  const access = await getAccess(userId);
  if (access.kind !== "trial" && access.kind !== "active" && access.kind !== "past_due") redirect("/perfil/suscripcion");

  const [sub, user, movements] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId }, select: { trialEndsAt: true, currentPeriodEnd: true, cancelAt: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
    prisma.transaction.count({ where: { userId } }),
  ]);
  if (sub?.cancelAt) redirect("/perfil/suscripcion");

  const until = (access.kind === "trial" ? sub?.trialEndsAt : sub?.currentPeriodEnd) ?? null;
  const untilLabel = until
    ? until.toLocaleDateString("es-PA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Panama" })
    : "el final de tu periodo";
  const days = user ? daysSince(user.createdAt) : 1;

  return (
    <div className="space-y-6 max-w-lg">
      <PageHeader title="Antes de irte" description="Esto es lo que llevas en Inverza." />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-blue-900 text-white p-4">
          <p className="text-3xl font-extrabold">{movements}</p>
          <p className="text-xs text-blue-200 mt-1">movimientos anotados</p>
        </div>
        <div className="rounded-2xl bg-blue-900 text-white p-4">
          <p className="text-3xl font-extrabold">{days}</p>
          <p className="text-xs text-blue-200 mt-1">{days === 1 ? "día" : "días"} ordenando tu plata</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 text-sm text-slate-700 dark:text-slate-300 space-y-2">
        <p className="font-semibold text-slate-900 dark:text-slate-50">Si cancelas, al terminar tu periodo:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Ya no podrás anotar gastos ni importar tu estado de cuenta.</li>
          <li>Se apagan los recordatorios de pagos y los avisos.</li>
          <li>Tus presupuestos y metas quedan congelados.</li>
          <li>Tus datos no se borran: podrás verlos y descargarlos.</li>
        </ul>
      </div>

      <CancelFlow accessUntil={untilLabel} />
    </div>
  );
}
