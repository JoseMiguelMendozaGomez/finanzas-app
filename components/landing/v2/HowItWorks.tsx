import Link from "next/link";
import PhoneFrame from "@/components/landing/PhoneFrame";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";

const steps = [
  {
    n: "1",
    title: "Crea tu cuenta",
    text: `Con tu correo o con Google. 30 segundos, sin tarjeta, y tienes ${FREE_TRIAL_DAYS} días con todo.`,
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
    <section id="como-funciona" className="relative overflow-hidden bg-blue-950 px-5 py-20 sm:px-6 sm:py-28 scroll-mt-4">
      <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,var(--color-blue-800)_0%,transparent_70%)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl">
        <p className="text-center text-sm font-bold uppercase tracking-[0.18em] text-accent-300">Así de simple</p>
        <h2 className="mt-3 text-center text-3xl font-extrabold tracking-tight text-white sm:text-5xl">Empiezas en un minuto</h2>
        <ol className="mt-16 grid gap-16 md:grid-cols-3 md:gap-8">
          {steps.map((s) => (
            <li key={s.n} className="text-center">
              <span className="inline-grid h-14 w-14 place-items-center rounded-2xl bg-accent-400 text-2xl font-extrabold text-slate-950 shadow-lg shadow-accent-500/30">
                {s.n}
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs leading-relaxed text-blue-100/85">{s.text}</p>
              <PhoneFrame src={s.src} alt={s.alt} className="mx-auto mt-8 max-w-[220px] ring-white/10" />
            </li>
          ))}
        </ol>
        <div className="mt-16 text-center">
          <Link
            href="/registro"
            data-cta="how"
            className="inline-flex items-center justify-center rounded-2xl bg-accent-400 px-8 py-4 text-lg font-bold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:-translate-y-0.5 hover:bg-accent-300"
          >
            Crear mi cuenta gratis
          </Link>
        </div>
      </div>
    </section>
  );
}
