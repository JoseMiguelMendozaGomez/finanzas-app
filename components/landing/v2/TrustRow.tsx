/** Íconos de línea (estilo Heroicons outline), sin emojis. */
const ICONS = {
  lock: "M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z",
  offline:
    "M3 3l18 18M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856a9.72 9.72 0 014.04-2.48m4.25-.27a9.72 9.72 0 015.498 2.75M1.924 8.674a14.24 14.24 0 015.68-3.37m4.396-.552c3.79 0 7.22 1.536 9.705 4.022M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z",
  shield:
    "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  tag: "M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3zM6 6h.008v.008H6V6z",
} as const;

const items: { icon: keyof typeof ICONS; title: string; text: string }[] = [
  { icon: "lock", title: "No pedimos la clave de tu banco", text: "Nunca. Anotas tú o subes el archivo del estado de cuenta." },
  { icon: "offline", title: "Funciona sin internet", text: "Anota en el bus o en el súper; se guarda cuando vuelve la señal." },
  { icon: "shield", title: "Tus datos no se venden", text: "Solo tú ves tus movimientos. Borras tu cuenta cuando quieras." },
  { icon: "tag", title: "Precio claro", text: "3 días gratis y luego $5.99 al mes o $47.99 al año. Cancelas en un toque desde tu perfil." },
];

export default function TrustRow() {
  return (
    <section className="py-16 sm:py-20 px-5 sm:px-6 bg-white dark:bg-slate-900 border-y border-slate-100 dark:border-slate-800">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-center">
          Tu información, bajo tu control
        </h2>
        <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((i) => (
            <li key={i.title} className="flex gap-4 lg:flex-col lg:gap-0">
              <span className="inline-flex w-11 h-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 ring-1 ring-blue-100 dark:ring-blue-500/20">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={ICONS[i.icon]} />
                </svg>
              </span>
              <div className="lg:mt-4">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{i.title}</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{i.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
