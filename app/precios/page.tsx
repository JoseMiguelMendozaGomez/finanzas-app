import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import {
  ANNUAL_PER_MONTH_LABEL,
  ANNUAL_PRICE_LABEL,
  ANNUAL_SAVINGS_PERCENT,
  PLAN_FEATURES,
  PLAN_PRICE_LABEL,
  REFUND_DAYS,
  TRIAL_DAYS,
} from "@/lib/billing/plan";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Precios — Inverza",
  description: `Inverza cuesta ${PLAN_PRICE_LABEL} USD al mes o ${ANNUAL_PRICE_LABEL} USD al año, con ${TRIAL_DAYS} días de prueba gratis. Cancelas cuando quieras.`,
};

const steps = [
  { title: "Creas tu cuenta", text: "Nombre, correo y contraseña. Sin pedirte la clave de tu banco." },
  { title: `${TRIAL_DAYS} días gratis`, text: "Pones tu tarjeta en el formulario seguro de Paddle. Hoy no pagas nada." },
  { title: "Empieza tu plan", text: `Al terminar la prueba: ${PLAN_PRICE_LABEL} al mes o ${ANNUAL_PRICE_LABEL} al año, según el que elegiste. Cancelas cuando quieras.` },
];

const faqs = [
  {
    q: "¿Qué incluye?",
    a: "Todo Inverza: no hay funciones escondidas ni planes más caros. El mensual y el anual incluyen lo mismo; solo cambia cada cuánto pagas.",
  },
  {
    q: "¿Me avisan antes de cobrar el plan anual?",
    a: "Sí. Te escribimos al correo de tu cuenta antes del primer cobro y unos días antes de cada renovación anual, con la fecha y el monto.",
  },
  {
    q: "¿Puedo pasar del plan mensual al anual?",
    a: "Sí. Cancela el mensual y, cuando termine el periodo que ya pagaste, elige el anual al reactivar. Tus datos se quedan igual.",
  },
  {
    q: "¿Por qué piden tarjeta para la prueba?",
    a: `Para que tu plan siga sin cortes al terminar los ${TRIAL_DAYS} días. Durante la prueba no se cobra nada; si cancelas antes de que termine, nunca se te cobra.`,
  },
  {
    q: "¿Quién me cobra?",
    a: "Paddle.com, nuestro revendedor oficial (Merchant of Record). En tu estado de cuenta aparece como PADDLE.NET* INVERZA. Inverza nunca ve ni guarda tu tarjeta.",
  },
  {
    q: "¿Cómo cancelo?",
    a: "Desde Perfil → Suscripción, en un par de toques. Sigues con todo hasta el final del periodo que ya pagaste y no se te vuelve a cobrar.",
  },
  {
    q: "¿Hay reembolsos?",
    a: `Sí: puedes pedir el reembolso del primer cobro dentro de ${REFUND_DAYS} días. Los detalles están en la Política de reembolsos.`,
  },
  {
    q: "¿Qué pasa con mis datos si cancelo?",
    a: "No se borran. Puedes verlos y descargarlos cuando quieras; para seguir anotando, reactivas tu plan.",
  },
  {
    q: "¿Cobran impuestos?",
    a: "Según tu país pueden aplicarse impuestos. Siempre verás el total exacto antes de confirmar.",
  },
];

export default function PreciosPage() {
  return (
    <>
      <Navbar />
      <main className="bg-slate-50 dark:bg-slate-950">
        <section className="px-5 sm:px-6 pt-28 pb-14 text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Un precio claro. Todo incluido.
          </h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Prueba Inverza {TRIAL_DAYS} días gratis. Paga mes a mes, o el año completo con {ANNUAL_SAVINGS_PERCENT}% de ahorro.
          </p>

          <div className="mt-10 max-w-xl mx-auto text-left rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8">
            <span className="inline-block rounded-full bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300 text-xs font-bold px-3 py-1">
              {TRIAL_DAYS} DÍAS GRATIS
            </span>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div data-plan-card="annual" className="rounded-2xl border-2 border-blue-600 dark:border-blue-400 p-4">
                <h2 className="font-bold text-slate-900 dark:text-slate-50">Anual</h2>
                <p className="mt-1">
                  <span className="text-3xl font-extrabold text-blue-700 dark:text-blue-300">{ANNUAL_PRICE_LABEL}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400"> USD / año</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Mejor precio: ahorras {ANNUAL_SAVINGS_PERCENT}%
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Equivale a {ANNUAL_PER_MONTH_LABEL} al mes. Un solo pago; se renueva cada año.
                </p>
              </div>
              <div data-plan-card="monthly" className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <h2 className="font-bold text-slate-900 dark:text-slate-50">Mensual</h2>
                <p className="mt-1">
                  <span className="text-3xl font-extrabold text-blue-700 dark:text-blue-300">{PLAN_PRICE_LABEL}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400"> USD / mes</span>
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Se renueva cada mes. Cancela cuando quieras.</p>
              </div>
            </div>
            <ul className="mt-6 space-y-3">
              {PLAN_FEATURES.map((f) => (
                <li key={f} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <span aria-hidden="true" className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[11px] font-black">
                    ✓
                  </span>
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/registro"
              className="mt-8 block text-center py-3.5 rounded-xl bg-accent-500 hover:bg-accent-600 text-white font-bold shadow-lg shadow-accent-500/25"
            >
              Empezar {TRIAL_DAYS} días gratis
            </Link>
            <p className="mt-3 text-xs text-center text-slate-500 dark:text-slate-400">
              Hoy no pagas nada. Al terminar la prueba se cobran {PLAN_PRICE_LABEL} USD cada mes o {ANNUAL_PRICE_LABEL} USD cada año, según tu plan, hasta que canceles.
            </p>
          </div>
        </section>

        <section className="px-5 sm:px-6 pb-16">
          <ol className="max-w-4xl mx-auto grid sm:grid-cols-3 gap-4">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <span className="grid size-8 place-items-center rounded-full bg-blue-600 text-white text-sm font-bold">{i + 1}</span>
                <p className="mt-3 font-semibold text-slate-900 dark:text-slate-50">{s.title}</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="px-5 sm:px-6 pb-20">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-center text-slate-900 dark:text-slate-50 mb-8">Preguntas sobre el pago</h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 dark:text-slate-100 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="text-blue-600 dark:text-blue-400 text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-slate-600 dark:text-slate-400 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-8 text-sm text-center text-slate-500 dark:text-slate-400">
              Lee los <Link href="/terminos#suscripcion" className="underline">Términos</Link>, la{" "}
              <Link href="/reembolsos" className="underline">Política de reembolsos</Link> y la{" "}
              <Link href="/privacidad" className="underline">Política de privacidad</Link>. ¿Dudas? Escríbenos a{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
