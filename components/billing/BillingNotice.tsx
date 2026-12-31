import Link from "next/link";
import type { Access } from "@/lib/billing/access";
import { daysLeft } from "@/lib/billing/rules";

/**
 * Franja arriba del dashboard cuando hace falta actuar: prueba gratis sin tarjeta (días que
 * quedan, más fuerte los últimos 2), prueba terminada, falló el cobro o la suscripción terminó.
 * En la prueba con tarjeta o activa no se muestra nada (no le recordamos cancelar a nadie).
 */
export default function BillingNotice({ access }: { access: Access }) {
  if (access.kind === "free_trial") {
    const left = daysLeft(access.endsAt);
    const urgent = left <= 2;
    const when = left <= 1 ? "Hoy es tu último día" : `Te quedan ${left} días`;
    return (
      <div
        data-billing-notice="free_trial"
        role="region"
        aria-label="Prueba gratis"
        className={`mb-6 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between ${
          urgent
            ? "border-accent-300 dark:border-accent-500/40 bg-accent-50 dark:bg-accent-500/10"
            : "border-blue-100 dark:border-blue-500/20 bg-blue-50/60 dark:bg-blue-500/5"
        }`}
      >
        <p className="text-sm text-slate-700 dark:text-slate-200">
          <strong>{when} de prueba gratis.</strong>{" "}
          {urgent
            ? "Elige tu plan para seguir anotando sin cortes. Tus datos se quedan contigo."
            : "Todo está incluido y sin tarjeta. Cuando quieras, eliges tu plan."}
        </p>
        <Link
          href="/suscripcion"
          className={`shrink-0 py-2 px-4 rounded-xl text-sm font-semibold text-center ${
            urgent
              ? "bg-accent-500 hover:bg-accent-600 text-white"
              : "bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-200 hover:bg-blue-50"
          }`}
        >
          {urgent ? "Elegir mi plan" : "Ver planes"}
        </Link>
      </div>
    );
  }
  if (access.kind === "trial_over") {
    return (
      <div data-billing-notice="trial_over" role="region" aria-label="Prueba gratis terminada" className="mb-6 rounded-2xl border border-accent-300 dark:border-accent-500/40 bg-accent-50 dark:bg-accent-500/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          <strong>Tu semana gratis terminó.</strong> Tus datos siguen aquí: puedes verlos y descargarlos. Para seguir
          anotando, elige tu plan.
        </p>
        <Link href="/suscripcion" className="shrink-0 py-2 px-4 rounded-xl bg-accent-500 hover:bg-accent-600 text-white text-sm font-semibold text-center">
          Elegir mi plan
        </Link>
      </div>
    );
  }
  if (access.kind === "past_due") {
    return (
      <div data-billing-notice="past_due" role="region" aria-label="Problema con el pago" className="mb-6 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          <strong>No pudimos cobrar tu suscripción.</strong> Actualiza tu tarjeta para no perder el acceso.
        </p>
        <Link href="/perfil/suscripcion" className="shrink-0 py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold text-center">
          Actualizar tarjeta
        </Link>
      </div>
    );
  }
  if (access.kind === "ended") {
    return (
      <div data-billing-notice="ended" role="region" aria-label="Suscripción terminada" className="mb-6 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          <strong>Tu suscripción terminó.</strong> Tus datos siguen aquí: puedes verlos y descargarlos. Para seguir
          anotando, reactiva tu plan.
        </p>
        <Link href="/suscripcion" className="shrink-0 py-2 px-4 rounded-xl bg-accent-500 hover:bg-accent-600 text-white text-sm font-semibold text-center">
          Reactivar mi plan
        </Link>
      </div>
    );
  }
  return null;
}
