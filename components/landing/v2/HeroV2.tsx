import Button from "@/components/ui/Button";
import Navbar from "@/components/landing/Navbar";
import PhoneFrame from "@/components/landing/PhoneFrame";

/** Portada orientada a registro: habla del problema (la quincena) antes que de las funciones. */
export default function HeroV2() {
  return (
    <section
      data-hero
      className="relative overflow-hidden pt-[calc(6rem+env(safe-area-inset-top))] pb-14 sm:pb-20 bg-blue-950"
    >
      <Navbar onDark />
      <div className="absolute inset-0 bg-gradient-to-b from-blue-900 via-blue-950 to-slate-950" aria-hidden="true" />
      <div className="absolute -top-24 right-0 w-[28rem] h-[28rem] rounded-full bg-accent-500/25 blur-3xl pointer-events-none" aria-hidden="true" />
      <div className="absolute bottom-0 -left-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" aria-hidden="true" />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-6 grid grid-cols-1 gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-sm font-medium text-accent-200 mb-6">
            Hecha en Panamá · gratis
          </p>

          <h1 className="text-[2.15rem] leading-[1.1] sm:text-5xl lg:text-6xl font-bold tracking-tight text-white">
            ¿Cobraste la quincena y{" "}
            <span className="text-accent-300">ya no queda nada?</span>
          </h1>

          <p className="mt-5 text-lg sm:text-xl text-blue-100/90 max-w-xl mx-auto lg:mx-0 leading-relaxed">
            Inverza te muestra en qué se te va el dinero. Anotas un gasto en 3 segundos y{" "}
            <strong className="text-white font-semibold">no tienes que conectar tu banco</strong>.
          </p>

          <div className="mt-8 flex flex-col items-center lg:items-start gap-3">
            <Button
              href="/registro"
              size="lg"
              className="w-full sm:w-auto bg-accent-400! text-slate-950! hover:bg-accent-300! text-lg! px-9! py-4!"
            >
              Crear mi cuenta gratis
            </Button>
            <p className="text-sm text-blue-200/80">Toma 30 segundos · sin tarjeta · sin clave del banco</p>
          </div>

          <a
            href="#calculadora"
            className="mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-blue-100 underline decoration-blue-300/50 underline-offset-4 hover:text-white"
          >
            ¿Cuánto se te va en gastitos? Calcúlalo ↓
          </a>
        </div>

        <div className="relative mx-auto w-full max-w-[250px] sm:max-w-[290px] lg:max-w-[320px]">
          <PhoneFrame src="/landing/inicio.jpg" alt="Pantalla de inicio de Inverza con el balance del mes" priority />
          <div className="absolute -left-6 sm:-left-20 top-16 rounded-2xl bg-white dark:bg-slate-800 shadow-xl px-4 py-3 text-left -rotate-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">Delivery este mes</p>
            <p className="text-base font-bold text-red-600 dark:text-red-400">$86.40 ↑ 32%</p>
          </div>
          <div className="absolute -right-5 sm:-right-16 bottom-20 rounded-2xl bg-white dark:bg-slate-800 shadow-xl px-4 py-3 text-left rotate-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Te quedan para comida</p>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">$124.00</p>
          </div>
        </div>
      </div>
    </section>
  );
}
