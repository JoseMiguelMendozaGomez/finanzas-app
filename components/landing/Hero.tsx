import Button from "@/components/ui/Button";
import Navbar from "@/components/landing/Navbar";

export default function Hero() {
  return (
    <section className="relative min-h-dvh flex items-center justify-center overflow-hidden pt-[calc(6rem+env(safe-area-inset-top))] pb-16">
      {/* El pt de la sección deja libre la barra superior (absoluta) cuando el contenido no cabe en la pantalla del celular. */}
      <Navbar />
      {/* Fondo cálido — domingo tranquilo, no hero oscuro */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-50 to-blue-100 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950" />

      {/* Patrón de puntos decorativo */}
      <div
        className="absolute inset-0 opacity-40 bg-dots"
      />

      {/* Círculos decorativos de fondo */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-accent-400/20 rounded-full blur-3xl pointer-events-none" />

      {/* Contenido */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 bg-white/70 dark:bg-slate-900/70 border border-blue-200 dark:border-blue-800 rounded-full px-4 py-2 mb-8 shadow-sm">
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
          <span className="text-blue-700 dark:text-blue-400 text-sm font-medium tracking-wide">
            Gratis durante el lanzamiento
          </span>
        </div>

        {/* Título */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-slate-900 dark:text-slate-50 leading-tight tracking-tight mb-6">
          Controla tus{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-accent-600 dark:from-blue-400 dark:to-accent-400">
            finanzas personales
          </span>{" "}
          de forma inteligente
        </h1>

        {/* Subtítulo */}
        <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Gestiona ingresos, gastos, metas de ahorro y recordatorios desde una
          sola plataforma.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button href="/registro" variant="primary" size="lg">
            Crear cuenta gratis
          </Button>
          <Button href="/login" variant="outline" size="lg">
            Iniciar sesión
          </Button>
        </div>

        {/* Indicadores de confianza */}
        <div className="mt-14 flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10 text-slate-600 dark:text-slate-400 text-sm">
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 text-blue-600 dark:text-blue-400"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
            <span>Sin tarjeta de crédito</span>
          </div>
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 text-blue-600 dark:text-blue-400"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
            <span>Configuración en minutos</span>
          </div>
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 text-blue-600 dark:text-blue-400"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
            <span>Funciona sin internet</span>
          </div>
        </div>
      </div>

      {/* Flecha scroll down */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-slate-400 dark:text-slate-500 animate-bounce">
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </div>
    </section>
  );
}
