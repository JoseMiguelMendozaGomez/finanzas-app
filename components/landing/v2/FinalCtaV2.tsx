import Link from "next/link";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";
import { Icon } from "./icons";

export default function FinalCtaV2() {
  return (
    <section className="bg-slate-50 px-5 py-16 sm:px-6 sm:py-24 dark:bg-slate-950">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2.25rem] bg-blue-950 px-6 py-16 text-center shadow-2xl shadow-blue-900/30 sm:px-12 sm:py-20">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent-500/35 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-blue-500/30 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Que la próxima quincena <span className="text-accent-300">te rinda.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-lg text-blue-100">
            Crea tu cuenta, anota tu primer gasto hoy y en una semana ya sabes a dónde se va tu plata.
          </p>
          <Link
            href="/registro"
            data-cta="final"
            className="group mt-9 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-400 px-9 py-4 text-lg font-bold text-slate-950 shadow-[0_10px_40px_-8px] shadow-accent-400/60 transition hover:-translate-y-0.5 hover:bg-accent-300 sm:w-auto"
          >
            Empezar mis {FREE_TRIAL_DAYS} días gratis
            <Icon name="arrow" className="h-5 w-5 transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
          </Link>
          <p className="mt-5 text-sm text-blue-200/80">Sin tarjeta · sin clave del banco · nada que cancelar</p>
        </div>
      </div>
    </section>
  );
}
