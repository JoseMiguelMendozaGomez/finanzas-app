interface Point {
  title: string;
  text: string;
}

/** Lo que hace distinta a Inverza, en una línea cada cosa. */
const points: Point[] = [
  { title: "Importa tu banco", text: "Sube el CSV de tu estado de cuenta y listo." },
  { title: "Sin internet", text: "Anota en el bus o en el súper; se sincroniza después." },
  { title: "Tu tarjeta al día", text: "Te dice cuánto pagar y antes de qué fecha." },
  { title: "$0", text: "Gratis durante el lanzamiento." },
];

export default function Stats() {
  return (
    <section className="py-14 px-6 bg-white dark:bg-slate-800 border-y border-slate-100 dark:border-slate-800">
      <ul className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
        {points.map((p) => (
          <li key={p.title} className="text-center md:text-left">
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{p.title}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{p.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
