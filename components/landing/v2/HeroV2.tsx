import Link from "next/link";
import Navbar from "@/components/landing/Navbar";
import PhoneFrame from "@/components/landing/PhoneFrame";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";
import { Icon } from "./icons";

const PROMISES = ["Sin tarjeta", "Sin clave del banco", "Nada que cancelar"] as const;

/** Portada: habla del problema (la quincena) y quita el miedo a probar (sin tarjeta). */
export default function HeroV2() {
  return (
    <section data-hero className="relative overflow-hidden bg-blue-950 pt-[calc(6.5rem+env(safe-area-inset-top))] pb-16 sm:pb-24">
      <Navbar onDark />
      {/* Fondo: degradado ciruela con luces durazno y una rejilla muy suave. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_80%_0%,var(--color-blue-700)_0%,var(--color-blue-950)_55%,var(--color-slate-950)_100%)]" aria-hidden="true" />
      <div className="absolute -top-32 right-[-10%] h-[34rem] w-[34rem] rounded-full bg-accent-500/30 blur-[110px] pointer-events-none" aria-hidden="true" />
      <div className="absolute bottom-[-20%] left-[-15%] h-[28rem] w-[28rem] rounded-full bg-blue-400/20 blur-[100px] pointer-events-none" aria-hidden="true" />
      <div
        className="absolute inset-0 opacity-[0.07] pointer-events-none [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 gap-14 px-5 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div className="text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent-300/40 bg-accent-400/15 px-3.5 py-1.5 text-xs font-bold tracking-wide text-accent-200 sm:text-sm">
            <Icon name="gift" className="h-4 w-4" strokeWidth={2} />
            {FREE_TRIAL_DAYS} DÍAS GRATIS · SIN TARJETA
          </p>

          <h1 className="mt-6 text-[2.35rem] font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-[4.1rem]">
            ¿Cobraste la quincena y{" "}
            <span className="bg-gradient-to-r from-accent-300 via-accent-200 to-accent-400 bg-clip-text text-transparent">
              ya no queda nada?
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-blue-100/90 sm:text-xl lg:mx-0">
            Inverza te muestra en qué se te va el dinero. Anotas un gasto en 3 segundos y{" "}
            <strong className="font-semibold text-white">no tienes que conectar tu banco</strong>.
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link
              href="/registro"
              data-cta="hero"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-400 px-8 py-4 text-lg font-bold text-slate-950 shadow-[0_10px_40px_-8px] shadow-accent-400/60 transition hover:-translate-y-0.5 hover:bg-accent-300 sm:w-auto"
            >
              Empezar gratis
              <Icon name="arrow" className="h-5 w-5 transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
            </Link>
            <a
              href="#como-funciona"
              className="inline-flex w-full items-center justify-center rounded-2xl border border-white/25 px-7 py-4 text-base font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Ver cómo funciona
            </a>
          </div>

          <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-blue-100 lg:justify-start">
            {PROMISES.map((p) => (
              <li key={p} className="inline-flex items-center gap-1.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                  <Icon name="check" className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[300px] lg:max-w-[330px]">
          <div className="absolute inset-x-[-15%] top-[10%] bottom-[5%] rounded-full bg-gradient-to-tr from-accent-500/40 to-blue-400/30 blur-3xl" aria-hidden="true" />
          <PhoneFrame src="/landing/inicio.webp" alt="Pantalla de inicio de Inverza con el balance del mes" priority className="relative rotate-[-2deg]" />
          <div className="absolute -left-8 top-14 -rotate-6 rounded-2xl bg-white px-4 py-3 text-left shadow-2xl ring-1 ring-black/5 sm:-left-24 dark:bg-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Delivery este mes</p>
            <p className="text-base font-bold text-red-600 dark:text-red-400">$86.40 ↑ 32%</p>
          </div>
          <div className="absolute -right-6 bottom-24 rotate-3 rounded-2xl bg-white px-4 py-3 text-left shadow-2xl ring-1 ring-black/5 sm:-right-20 dark:bg-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Te quedan para comida</p>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">$124.00</p>
            <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
              <div className="h-full w-[62%] rounded-full bg-emerald-500" />
            </div>
          </div>
          <div className="absolute -right-3 top-4 hidden rotate-6 items-center gap-2 rounded-full bg-accent-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-xl sm:flex">
            <Icon name="bolt" className="h-4 w-4" strokeWidth={2} />3 segundos
          </div>
        </div>
      </div>
    </section>
  );
}
