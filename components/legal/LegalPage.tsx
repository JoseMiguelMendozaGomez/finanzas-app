import Link from "next/link";
import { LEGAL_UPDATED } from "@/lib/legal";

/** Marco común de Términos y Privacidad: título, índice con enlaces y secciones numeradas. */
export default function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: React.ReactNode;
  sections: { id: string; title: string; body: React.ReactNode }[];
}) {
  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 px-4 sm:px-6 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <article className="max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-10 space-y-8 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <header className="space-y-2">
          <Link href="/" className="text-blue-600 dark:text-blue-400 text-sm font-medium">
            ← Volver a Inverza
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white pt-2">{title}</h1>
          <p className="text-slate-500 dark:text-slate-400">Última actualización: {LEGAL_UPDATED}</p>
          <div className="pt-2 space-y-2">{intro}</div>
        </header>

        <nav aria-label="Contenido" className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
          <p className="font-semibold text-slate-900 dark:text-white mb-2">Contenido</p>
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-1 list-decimal pl-5">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="space-y-2 scroll-mt-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {i + 1}. {s.title}
            </h2>
            <div className="space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline">
              {s.body}
            </div>
          </section>
        ))}

        <footer className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
          <Link href="/terminos" className="hover:underline">Términos y condiciones</Link>
          <Link href="/privacidad" className="hover:underline">Política de privacidad</Link>
          <Link href="/seguridad" className="hover:underline">Seguridad</Link>
          <Link href="/instalar" className="hover:underline">Usar como App</Link>
        </footer>
      </article>
    </main>
  );
}
