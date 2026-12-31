import Link from "next/link";
import {
  ANNUAL_PER_MONTH_LABEL,
  ANNUAL_PRICE_LABEL,
  ANNUAL_SAVINGS_PERCENT,
  FREE_TRIAL_DAYS,
  PLAN_PRICE_LABEL,
} from "@/lib/billing/plan";
import { Icon } from "./icons";

/** Precio en la portada: primero la semana gratis (sin riesgo), luego lo que cuesta. */
export default function PricingTeaser() {
  return (
    <section id="precio" className="relative overflow-hidden bg-white px-5 py-20 sm:px-6 sm:py-28 dark:bg-slate-900">
      <div className="absolute left-1/2 top-0 h-72 w-[50rem] -translate-x-1/2 rounded-full bg-accent-200/40 blur-3xl dark:bg-accent-500/10" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
        <div className="text-center lg:text-left">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-accent-600 dark:text-accent-300">Precio claro</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
            Pruébala una semana. <span className="text-blue-700 dark:text-blue-300">Gratis de verdad.</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-slate-600 dark:text-slate-400">
            Entras sin poner tarjeta y usas todo durante {FREE_TRIAL_DAYS} días. Si te sirve, eliges tu plan. Si no, no
            pasa nada: no hay nada que cancelar.
          </p>
          <p className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-left text-sm font-medium text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20">
            <Icon name="shield" className="h-5 w-5 shrink-0" />
            El plan anual sale a {ANNUAL_PER_MONTH_LABEL} al mes: menos que un café a la semana.
          </p>
        </div>

        <div className="rounded-[2rem] bg-gradient-to-br from-blue-800 via-blue-900 to-blue-950 p-2 shadow-2xl shadow-blue-900/30">
          <div className="rounded-[1.6rem] bg-white p-6 sm:p-8 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold text-slate-900 dark:text-slate-50">Inverza completo</p>
              <span className="rounded-full bg-accent-100 px-3 py-1 text-xs font-bold text-accent-800 dark:bg-accent-500/15 dark:text-accent-200">
                {FREE_TRIAL_DAYS} DÍAS GRATIS
              </span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="relative rounded-2xl border-2 border-blue-600 p-4 dark:border-blue-400">
                <span className="absolute -top-3 left-4 rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-blue-500">
                  −{ANNUAL_SAVINGS_PERCENT}%
                </span>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Anual</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">{ANNUAL_PER_MONTH_LABEL}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">al mes · {ANNUAL_PRICE_LABEL} al año</p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Mensual</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">{PLAN_PRICE_LABEL}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">al mes</p>
              </div>
            </div>
            <Link
              href="/registro"
              data-cta="pricing-teaser"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-500 py-4 text-lg font-bold text-white shadow-lg shadow-accent-500/30 transition hover:bg-accent-600"
            >
              Empezar mis {FREE_TRIAL_DAYS} días gratis
            </Link>
            <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
              Sin tarjeta. Al terminar la semana no se cobra nada.{" "}
              <Link href="/precios" className="font-semibold text-blue-700 underline dark:text-blue-300">
                Ver todos los detalles
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
