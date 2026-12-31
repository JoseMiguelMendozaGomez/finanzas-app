import { Icon, type IconName } from "./icons";

type Feature = { icon: IconName; title: string; text: string; visual?: React.ReactNode; wide?: boolean };

const Bar = ({ label, pct, tone }: { label: string; pct: number; tone: string }) => (
  <div>
    <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
      <span>{label}</span>
      <span className="tabular-nums">{pct}%</span>
    </div>
    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  </div>
);

const FEATURES: Feature[] = [
  {
    icon: "bolt",
    title: "Anotas en 3 segundos",
    text: "Tocas la categoría, escribes el monto y listo. Con favoritos, tu café de siempre queda en un toque.",
    wide: true,
    visual: (
      <div className="mt-5 flex flex-wrap gap-2" aria-hidden="true">
        {["Café $3", "Bus $1.25", "Súper $42", "Delivery $14"].map((c) => (
          <span key={c} className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
            {c}
          </span>
        ))}
      </div>
    ),
  },
  {
    icon: "chart",
    title: "Ves a dónde se va",
    text: "Tus gastos por categoría y contra el mes pasado.",
    visual: (
      <div className="mt-5 space-y-2.5" aria-hidden="true">
        <Bar label="Comida" pct={38} tone="bg-blue-500" />
        <Bar label="Delivery" pct={24} tone="bg-accent-500" />
        <Bar label="Transporte" pct={15} tone="bg-emerald-500" />
      </div>
    ),
  },
  {
    icon: "target",
    title: "Topes que avisan",
    text: "Ponte un tope por categoría y te avisamos al 80% y al 100%.",
    visual: (
      <div className="mt-5" aria-hidden="true">
        <Bar label="Salidas" pct={82} tone="bg-amber-500" />
        <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">Vas por el 82% de tu tope</p>
      </div>
    ),
  },
  { icon: "bell", title: "Ningún pago se te pasa", text: "Recordatorios de la luz, el alquiler o la tarjeta, antes de la fecha." },
  { icon: "upload", title: "Importa tu banco", text: "Sube el CSV del estado de cuenta y se ordena solo. Sin darnos tu clave." },
  { icon: "offline", title: "Funciona sin señal", text: "Anota en el bus o en el súper; se guarda cuando vuelve el internet." },
  { icon: "moon", title: "Un toque cada noche", text: "Si quieres, te preguntamos «¿gastaste algo hoy?» para que no se te olvide nada." },
];

export default function FeatureBento() {
  return (
    <section id="funciones" className="bg-slate-50 px-5 py-20 sm:px-6 sm:py-28 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl">
        <p className="text-center text-sm font-bold uppercase tracking-[0.18em] text-accent-600 dark:text-accent-300">Todo incluido</p>
        <h2 className="mx-auto mt-3 max-w-2xl text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
          Lo que necesitas para que la plata te rinda
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-lg text-slate-600 dark:text-slate-400">
          Sin hojas de cálculo, sin conectar el banco y sin aprender nada nuevo.
        </p>

        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li
              key={f.title}
              className={`group rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/5 dark:border-slate-800 dark:bg-slate-900 ${
                f.wide ? "sm:col-span-2" : ""
              } ${f.visual ? "lg:row-span-1" : ""}`}
            >
              <span className="inline-grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-lg shadow-blue-700/25">
                <Icon name={f.icon} className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-slate-50">{f.title}</h3>
              <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">{f.text}</p>
              {f.visual}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
