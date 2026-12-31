import PhoneFrame from "@/components/landing/PhoneFrame";

const steps = [
  {
    n: "1",
    title: "Crea tu cuenta",
    text: "Nombre, correo y contraseña. 30 segundos, y pruebas 3 días gratis.",
    src: "/landing/registro.webp",
    alt: "Formulario para crear una cuenta en Inverza",
  },
  {
    n: "2",
    title: "Anota o importa",
    text: "Toca la categoría y escribe el monto. O sube el CSV del estado de cuenta de tu banco.",
    src: "/landing/gasto.webp",
    alt: "Formulario para anotar un gasto",
  },
  {
    n: "3",
    title: "Mira a dónde se va",
    text: "Tus gastos por categoría y contra el mes pasado. Ponte un tope y te avisa.",
    src: "/landing/reportes.webp",
    alt: "Gráfico de gastos por categoría",
  },
] as const;

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="py-16 sm:py-24 px-5 sm:px-6 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-center">
          Empiezas en un minuto
        </h2>
        <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
          {steps.map((s) => (
            <li key={s.n} className="text-center">
              <span className="inline-flex w-12 h-12 items-center justify-center rounded-full bg-blue-600 text-white text-xl font-bold shadow-md">
                {s.n}
              </span>
              <h3 className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-50">{s.title}</h3>
              <p className="mt-2 text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">{s.text}</p>
              <PhoneFrame src={s.src} alt={s.alt} className="mt-7 mx-auto max-w-[220px]" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
