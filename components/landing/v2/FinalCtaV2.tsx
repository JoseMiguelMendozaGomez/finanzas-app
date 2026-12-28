import Button from "@/components/ui/Button";

export default function FinalCtaV2() {
  return (
    <section className="py-20 sm:py-24 px-5 sm:px-6 bg-gradient-to-br from-blue-800 to-blue-950 text-center">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
          Que la próxima quincena te rinda.
        </h2>
        <p className="mt-4 text-lg text-blue-100">Crea tu cuenta y anota tu primer gasto hoy.</p>
        <Button
          href="/registro"
          size="lg"
          className="mt-8 w-full sm:w-auto bg-accent-400! text-slate-950! hover:bg-accent-300! text-lg! px-9! py-4!"
        >
          Crear mi cuenta gratis
        </Button>
        <p className="mt-4 text-sm text-blue-200/80">Sin tarjeta · sin clave del banco</p>
      </div>
    </section>
  );
}
