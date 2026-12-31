import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";
import { Icon, type IconName } from "./icons";

const items: { icon: IconName; title: string; text: string }[] = [
  { icon: "lock", title: "No pedimos la clave de tu banco", text: "Nunca. Anotas tú o subes el archivo del estado de cuenta." },
  { icon: "card", title: "Sin tarjeta para probar", text: `Usas todo ${FREE_TRIAL_DAYS} días. Al terminar no se cobra nada si no eliges un plan.` },
  { icon: "shield", title: "Tus datos no se venden", text: "Solo tú ves tus movimientos. Los descargas o borras tu cuenta cuando quieras." },
  { icon: "phone", title: "En tu teléfono, como app", text: "Se instala desde el navegador en Android y iPhone, en un minuto." },
];

export default function TrustRow() {
  return (
    <section className="bg-white px-5 py-16 sm:px-6 sm:py-20 dark:bg-slate-900">
      <div className="mx-auto max-w-6xl rounded-[2rem] border border-slate-200 bg-slate-50/70 p-7 sm:p-10 dark:border-slate-800 dark:bg-slate-950/60">
        <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Tu información, bajo tu control
        </h2>
        <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((i) => (
            <li key={i.title} className="flex gap-4 lg:flex-col lg:gap-0">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-300 dark:ring-slate-700">
                <Icon name={i.icon} />
              </span>
              <div className="lg:mt-4">
                <p className="font-bold text-slate-900 dark:text-slate-100">{i.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{i.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
