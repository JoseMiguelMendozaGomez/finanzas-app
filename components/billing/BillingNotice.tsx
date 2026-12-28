import Link from "next/link";
import type { Access } from "@/lib/billing/access";
import { PLAN_PRICE_LABEL } from "@/lib/billing/plan";

/**
 * Franja arriba del dashboard SOLO cuando hace falta actuar: falló el cobro o la suscripción
 * terminó. En prueba o activa no se muestra nada (no le recordamos cancelar a nadie).
 */
export default function BillingNotice({ access }: { access: Access }) {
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
          Reactivar por {PLAN_PRICE_LABEL}/mes
        </Link>
      </div>
    );
  }
  return null;
}
