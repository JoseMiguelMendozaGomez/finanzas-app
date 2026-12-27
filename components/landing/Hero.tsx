import Button from "@/components/ui/Button";
import Navbar from "@/components/landing/Navbar";
import PhoneFrame from "@/components/landing/PhoneFrame";

const checks = ["Sin tarjeta de crédito", "Funciona sin internet", "Tus datos no se venden"];

export default function Hero() {
  return (
    <section className="relative overflow-hidden pt-[calc(6.5rem+env(safe-area-inset-top))] pb-16 lg:min-h-dvh lg:flex lg:items-center">
      {/* El pt de la sección deja libre la barra superior (absoluta). */}
      <Navbar />
      <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-50 to-blue-100 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950" />
      <div className="absolute inset-0 opacity-40 bg-dots" />
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-accent-400/20 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-6 grid gap-12 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 bg-white/70 dark:bg-slate-900/70 border border-blue-200 dark:border-blue-800 rounded-full px-4 py-2 mb-7 shadow-sm">
            <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            <span className="text-blue-700 dark:text-blue-400 text-sm font-medium tracking-wide">
              Gratis durante el lanzamiento
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 dark:text-slate-50 leading-[1.08] tracking-tight mb-6">
            Anota un gasto en segundos.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-accent-600 dark:from-blue-400 dark:to-accent-400">
              Descubre en qué se te va el dinero.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-xl mx-auto lg:mx-0 mb-9 leading-relaxed">
            Tus cuentas, tarjetas, presupuestos y pagos en una sola app. Importa el estado de cuenta de tu banco y
            mira tu mes completo de un vistazo.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
            <Button href="/registro" variant="primary" size="lg">
              Crear cuenta gratis
            </Button>
            <Button href="#asi-se-ve" variant="outline" size="lg">
              Ver cómo se ve
            </Button>
          </div>

          <ul className="mt-10 flex flex-wrap items-center justify-center lg:justify-start gap-x-8 gap-y-3 text-slate-600 dark:text-slate-400 text-sm">
            {checks.map((c) => (
              <li key={c} className="flex items-center gap-2">
                <svg className="w-4 h-4 text-blue-600 dark:text-blue-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                {c}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[300px] lg:max-w-[330px]">
          <PhoneFrame src="/landing/inicio.jpg" alt="Pantalla de inicio de Inverza con el balance del mes" priority className="rotate-2" />
          <div className="absolute -left-6 sm:-left-16 bottom-16 rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-100 dark:border-slate-700 px-4 py-3 text-left -rotate-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Recordatorio</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Paga tu tarjeta antes del 05</p>
          </div>
        </div>
      </div>
    </section>
  );
}
