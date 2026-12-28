const items = [
  { icon: "🔒", title: "No pedimos la clave de tu banco", text: "Nunca. Anotas tú o subes el archivo del estado de cuenta." },
  { icon: "📵", title: "Funciona sin internet", text: "Anota en el bus o en el súper; se guarda cuando vuelve la señal." },
  { icon: "🙅", title: "Tus datos no se venden", text: "Solo tú ves tus movimientos. Borras tu cuenta cuando quieras." },
  { icon: "💸", title: "Gratis en el lanzamiento", text: "Sin tarjeta. Si un día hay plan de pago, avisamos 30 días antes." },
];

export default function TrustRow() {
  return (
    <section className="py-16 sm:py-20 px-5 sm:px-6 bg-white dark:bg-slate-900 border-y border-slate-100 dark:border-slate-800">
      <ul className="max-w-6xl mx-auto grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-5">
            <p className="text-2xl" aria-hidden="true">{i.icon}</p>
            <p className="mt-3 font-semibold text-slate-900 dark:text-slate-100">{i.title}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{i.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
