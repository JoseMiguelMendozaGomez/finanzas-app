import PhoneFrame from "@/components/landing/PhoneFrame";

const shots = [
  {
    src: "/landing/gasto.jpg",
    alt: "Formulario para anotar un gasto con categorías y cuentas",
    title: "Anotar es tocar y escribir el monto",
    text: "Eliges la categoría, la cuenta y el monto. Hoy, ayer o hace dos días con un toque.",
  },
  {
    src: "/landing/inicio.jpg",
    alt: "Resumen del mes con balance, ingresos y gastos",
    title: "Tu mes en una pantalla",
    text: "Cuánto entró, cuánto salió y si vas mejor o peor que el mes pasado.",
  },
  {
    src: "/landing/reportes.jpg",
    alt: "Gráfico de gastos por categoría",
    title: "Mira a dónde se fue",
    text: "Gastos por categoría y la diferencia contra el mes anterior.",
  },
];

export default function Showcase() {
  return (
    <section id="asi-se-ve" className="py-24 px-6 bg-slate-50 dark:bg-slate-900 scroll-mt-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">Así se ve</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">Capturas reales de la app, con datos de ejemplo.</p>
        </div>
        <ul className="grid gap-14 md:grid-cols-3 md:gap-10">
          {shots.map((s) => (
            <li key={s.src} className="text-center">
              <PhoneFrame src={s.src} alt={s.alt} className="mx-auto max-w-[250px]" />
              <h3 className="mt-7 text-lg font-semibold text-slate-900 dark:text-slate-50">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">{s.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
