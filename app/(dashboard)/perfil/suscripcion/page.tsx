import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { daysLeft, getAccess } from "@/lib/billing/access";
import { planOfPrice } from "@/lib/billing/config";
import { ANNUAL_PER_MONTH_LABEL, ANNUAL_PRICE_LABEL, FREE_TRIAL_DAYS, PLAN_PRICE_LABEL } from "@/lib/billing/plan";
import { PageHeader } from "@/components/ui";
import SubscriptionManage from "@/components/billing/SubscriptionManage";

export const metadata: Metadata = { title: "Suscripción — Inverza" };

const fmt = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString("es-PA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Panama" }) : "—";

export default async function SuscripcionPerfilPage() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect("/login");
  const access = await getAccess(userId);
  if (access.kind === "none") redirect("/suscripcion");

  if (access.kind === "free") {
    return (
      <div className="space-y-6">
        <PageHeader title="Suscripción" description="Tu plan de Inverza." />
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6">
          <p className="font-semibold text-slate-900 dark:text-slate-50">Tienes Inverza gratis</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tu cuenta es de las primeras de Inverza: no pagas nada. Gracias por estar desde el principio.
          </p>
        </div>
      </div>
    );
  }

  if (access.kind === "free_trial" || access.kind === "trial_over") {
    const over = access.kind === "trial_over";
    const end = over ? access.endedAt : access.endsAt;
    const left = over ? 0 : daysLeft(access.endsAt);
    return (
      <div className="space-y-6">
        <PageHeader title="Suscripción" description="Tu plan de Inverza." />
        <div data-subscription-status={access.kind} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="font-semibold text-slate-900 dark:text-slate-50">Prueba gratis de {FREE_TRIAL_DAYS} días</p>
            <span
              className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${
                over
                  ? "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              {over ? "TERMINADA" : left <= 1 ? "ÚLTIMO DÍA" : `QUEDAN ${left} DÍAS`}
            </span>
          </div>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">{over ? "Terminó el" : "Termina el"}</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 text-right">{fmt(end)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Tarjeta</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 text-right">No registraste ninguna</dd>
            </div>
          </dl>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {over
              ? "Tus datos siguen aquí: puedes verlos y descargarlos. Para seguir anotando, elige tu plan."
              : "Al terminar la prueba no se cobra nada: solo pasas a modo lectura hasta que elijas tu plan."}
          </p>
        </div>
        <Link href="/suscripcion" className="block text-center w-full py-3 rounded-xl bg-accent-500 hover:bg-accent-600 text-white font-semibold">
          {over ? "Elegir mi plan" : `Ver planes · desde ${ANNUAL_PER_MONTH_LABEL}/mes`}
        </Link>
      </div>
    );
  }

  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: { priceId: true, trialEndsAt: true, currentPeriodEnd: true, cancelAt: true },
  });

  const cancelAt = sub?.cancelAt ?? null;
  const status =
    access.kind === "ended"
      ? { label: "TERMINADA", cls: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300" }
      : cancelAt
        ? { label: `TERMINA EL ${fmt(cancelAt).toUpperCase()}`, cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" }
        : access.kind === "trial"
          ? { label: "PRUEBA GRATIS", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" }
          : access.kind === "past_due"
            ? { label: "PAGO PENDIENTE", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" }
            : { label: "ACTIVA", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" };

  const annual = planOfPrice(sub?.priceId) === "annual";
  const rows: [string, string][] = [["Precio", annual ? `${ANNUAL_PRICE_LABEL} USD / año` : `${PLAN_PRICE_LABEL} USD / mes`]];
  if (access.kind === "trial" && !cancelAt) rows.push(["Tu plan empieza el", fmt(sub?.trialEndsAt)]);
  if (access.kind === "active" && !cancelAt) rows.push(["Próximo cobro", fmt(sub?.currentPeriodEnd)]);
  if (cancelAt) rows.push(["Tienes acceso hasta", fmt(cancelAt)]);

  return (
    <div className="space-y-6">
      <PageHeader title="Suscripción" description="Tu plan, tu tarjeta y tus recibos." />

      <div data-subscription-status={access.kind} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="font-semibold text-slate-900 dark:text-slate-50">{annual ? "Inverza anual" : "Inverza mensual"}</p>
          <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${status.cls}`}>{status.label}</span>
        </div>
        <dl className="space-y-1.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {access.kind === "ended" ? (
        <Link href="/suscripcion" className="block text-center w-full py-3 rounded-xl bg-accent-500 hover:bg-accent-600 text-white font-semibold">
          Reactivar mi plan
        </Link>
      ) : (
        <SubscriptionManage cancelScheduled={cancelAt !== null} />
      )}

      {access.kind !== "ended" && !cancelAt && (
        <p className="text-center pt-6">
          <Link href="/perfil/suscripcion/cancelar" data-cancel-link className="text-xs text-slate-400 dark:text-slate-500 hover:underline">
            Cancelar suscripción
          </Link>
        </p>
      )}
      <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        Pagos procesados por Paddle.com, vendedor oficial de Inverza.
      </p>
    </div>
  );
}
