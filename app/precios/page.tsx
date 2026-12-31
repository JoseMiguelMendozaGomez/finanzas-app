import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import { Icon, type IconName } from "@/components/landing/v2/icons";
import {
  ANNUAL_PER_MONTH_LABEL,
  ANNUAL_PRICE_LABEL,
  ANNUAL_SAVINGS_PERCENT,
  FREE_TRIAL_DAYS,
  PLAN_FEATURES,
  PLAN_PRICE_LABEL,
  REFUND_DAYS,
} from "@/lib/billing/plan";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Precios — Inverza",
  description: `Prueba Inverza ${FREE_TRIAL_DAYS} días gratis, sin tarjeta. Luego ${PLAN_PRICE_LABEL} USD al mes o ${ANNUAL_PRICE_LABEL} USD al año. Todo incluido.`,
};

const timeline: { icon: IconName; when: string; title: string; text: string }[] = [
  { icon: "gift", when: "Hoy", title: "Entras sin tarjeta", text: "Creas tu cuenta y usas todo Inverza, sin límites ni funciones escondidas." },
  { icon: "chart", when: "Días 1 a 5", title: "Ves a dónde se va", text: "Anotas lo que gastas y en pocos días aparecen tus gastos hormiga." },
  { icon: "bell", when: `Día ${FREE_TRIAL_DAYS - 2}`, title: "Te avisamos", text: "Te escribimos antes de que termine la prueba. Sin sorpresas." },
  { icon: "check", when: `Día ${FREE_TRIAL_DAYS}`, title: "Tú decides", text: "Eliges tu plan y sigues. Si no, no se cobra nada y tus datos quedan guardados." },
];

const faqs = [
  {
    q: "¿De verdad no tengo que poner tarjeta?",
    a: `De verdad. Los ${FREE_TRIAL_DAYS} días de prueba no piden ningún medio de pago. La tarjeta solo se pone si decides quedarte con un plan.`,
  },
  {
    q: "¿Qué pasa si no elijo un plan al terminar la prueba?",
    a: "No se cobra nada. Tu cuenta queda en modo lectura: puedes ver y descargar todo lo que anotaste. Cuando elijas un plan, sigues donde lo dejaste.",
  },
  {
    q: "¿Qué incluye?",
    a: "Todo Inverza: no hay funciones escondidas ni planes más caros. El mensual y el anual incluyen lo mismo; solo cambia cada cuánto pagas.",
  },
  {
    q: "¿Me avisan antes de cobrar el plan anual?",
    a: "Sí. Te escribimos al correo de tu cuenta unos días antes de cada renovación anual, con la fecha y el monto.",
  },
  {
    q: "¿Puedo pasar del plan mensual al anual?",
    a: "Sí. Cancela el mensual y, cuando termine el periodo que ya pagaste, elige el anual al reactivar. Tus datos se quedan igual.",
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
    q: "¿Cobran impuestos?",
    a: "Según tu país pueden aplicarse impuestos. Siempre verás el total exacto antes de confirmar.",
  },
];

const Check = () => (
  <span aria-hidden="true" className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
    <Icon name="check" className="h-3 w-3" strokeWidth={3.2} />
  </span>
);

export default function PreciosPage() {
  return (
    <>
      <main className="bg-slate-50 dark:bg-slate-950">
        <section className="relative overflow-hidden bg-blue-950 px-5 pb-40 pt-[calc(7.5rem+env(safe-area-inset-top))] text-center sm:px-6">
          <Navbar onDark />
          <div className="absolute inset-0 bg-[radial-gradient(100%_80%_at_50%_0%,var(--color-blue-700)_0%,var(--color-blue-950)_60%)]" aria-hidden="true" />
          <div className="absolute -top-24 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-accent-500/25 blur-[110px]" aria-hidden="true" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full border border-accent-300/40 bg-accent-400/15 px-3.5 py-1.5 text-xs font-bold tracking-wide text-accent-200 sm:text-sm">
              <Icon name="gift" className="h-4 w-4" strokeWidth={2} />
              {FREE_TRIAL_DAYS} DÍAS GRATIS · SIN TARJETA
            </p>
            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              Un precio claro. <span className="text-accent-300">Todo incluido.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-blue-100/90">
              Pruébala una semana sin poner tarjeta. Si te sirve, pagas mes a mes o el año completo con{" "}
              {ANNUAL_SAVINGS_PERCENT}% de ahorro.
            </p>
          </div>
        </section>

        <section className="relative z-10 -mt-28 px-5 sm:px-6">
          <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
            <div data-plan-card="annual" className="relative rounded-[2rem] bg-gradient-to-br from-accent-300 via-accent-400 to-blue-500 p-[2px] shadow-2xl shadow-blue-900/25">
              <div className="h-full rounded-[calc(2rem-2px)] bg-white p-7 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Anual</h2>
                  <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white dark:bg-blue-500">
                    MEJOR PRECIO · −{ANNUAL_SAVINGS_PERCENT}%
                  </span>
                </div>
                <p className="mt-5">
                  <span className="text-5xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">{ANNUAL_PER_MONTH_LABEL}</span>
                  <span className="text-slate-500 dark:text-slate-400"> USD / mes</span>
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Un solo pago de <strong className="text-slate-700 dark:text-slate-200">{ANNUAL_PRICE_LABEL} USD al año</strong>. Menos que un café a la semana.
                </p>
                <Link
                  href="/registro"
                  data-cta="precios-anual"
                  className="mt-7 flex w-full items-center justify-center rounded-2xl bg-accent-500 py-4 text-lg font-bold text-white shadow-lg shadow-accent-500/30 transition hover:bg-accent-600"
                >
                  Empezar {FREE_TRIAL_DAYS} días gratis
                </Link>
              </div>
            </div>

            <div data-plan-card="monthly" className="rounded-[2rem] border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Mensual</h2>
              <p className="mt-5">
                <span className="text-5xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">{PLAN_PRICE_LABEL}</span>
                <span className="text-slate-500 dark:text-slate-400"> USD / mes</span>
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Se renueva cada mes. Cancelas cuando quieras.</p>
              <Link
                href="/registro"
                data-cta="precios-mensual"
                className="mt-7 flex w-full items-center justify-center rounded-2xl border-2 border-blue-600 py-[0.9rem] text-lg font-bold text-blue-700 transition hover:bg-blue-50 dark:border-blue-400 dark:text-blue-200 dark:hover:bg-blue-500/10"
              >
                Empezar {FREE_TRIAL_DAYS} días gratis
              </Link>
            </div>
          </div>

          <div className="mx-auto mt-5 max-w-4xl rounded-[2rem] border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
            <p className="font-bold text-slate-900 dark:text-slate-50">Los dos planes incluyen todo:</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {PLAN_FEATURES.map((f) => (
                <li key={f} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <Check />
                  {f}
                </li>
              ))}
              <li className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
                <Check />
                Se instala como app en Android y iPhone
              </li>
            </ul>
          </div>
        </section>

        <section className="px-5 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <p className="text-center text-sm font-bold uppercase tracking-[0.18em] text-accent-600 dark:text-accent-300">Sin letra pequeña</p>
            <h2 className="mt-3 text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
              Así son tus {FREE_TRIAL_DAYS} días gratis
            </h2>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {timeline.map((t, i) => (
                <li key={t.title} className="relative rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-11 w-11 place-items-center rounded-2xl ${
                        i === timeline.length - 1
                          ? "bg-accent-400 text-slate-950"
                          : "bg-gradient-to-br from-blue-600 to-blue-800 text-white"
                      }`}
                    >
                      <Icon name={t.icon} className="h-5 w-5" strokeWidth={2} />
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{t.when}</span>
                  </div>
                  <p className="mt-4 font-bold text-slate-900 dark:text-slate-50">{t.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-5 pb-20 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <h2 className="mb-8 text-center text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-50">Preguntas sobre el pago</h2>
            <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 dark:text-slate-100 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="text-xl leading-none text-blue-600 transition-transform group-open:rotate-45 dark:text-blue-400" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{f.a}</p>
                </details>
              ))}
            </div>

            <div className="mt-14 rounded-[2rem] bg-blue-950 p-8 text-center sm:p-10">
              <p className="text-2xl font-extrabold text-white sm:text-3xl">Empieza hoy, decide en una semana.</p>
              <Link
                href="/registro"
                data-cta="precios-final"
                className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-accent-400 px-8 py-4 text-lg font-bold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:bg-accent-300 sm:w-auto"
              >
                Crear mi cuenta gratis
              </Link>
              <p className="mt-4 text-sm text-blue-200/80">Sin tarjeta · sin clave del banco · nada que cancelar</p>
            </div>

            <p className="mt-10 text-center text-sm text-slate-500 dark:text-slate-400">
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
