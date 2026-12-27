import { LogoMark } from "@/components/brand/Logo";
import Button from "@/components/ui/Button";

export default function CtaFinal() {
  return (
    <section className="py-24 px-6 bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900 relative overflow-hidden">
      {/* Decoración de fondo */}
      <div className="absolute top-0 left-0 w-64 h-64 bg-blue-500/30 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-blue-800/40 rounded-full translate-x-1/3 translate-y-1/3 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-3xl mx-auto text-center">
        {/* Ícono */}
        <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-8 border border-white/20">
          <LogoMark variant="dark" className="h-11 w-auto" />
        </div>

        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white leading-tight mb-6">
          Empieza hoy a tomar control de tus finanzas.
        </h2>

        <p className="text-blue-100 text-lg mb-10 max-w-xl mx-auto leading-relaxed">
          Únete y comienza a gestionar tu dinero de manera inteligente. Es
          rápido, sencillo y gratis durante el lanzamiento.
        </p>

        <Button
          href="/registro"
          variant="secondary"
          size="lg"
          className="dark:bg-white! dark:text-blue-700! dark:border-white! dark:hover:bg-blue-50!"
        >
          Crear cuenta gratis →
        </Button>

        <p className="mt-6 text-blue-200 text-sm">
          Sin tarjeta de crédito · Gratis durante el lanzamiento
        </p>
      </div>
    </section>
  );
}
