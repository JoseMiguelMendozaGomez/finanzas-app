import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de privacidad — Inverza",
  description: "Qué datos guarda Inverza, para qué y cómo eliminarlos.",
};

// Las tiendas de apps (Google Play y App Store) piden un contacto real. Completar antes de publicar.
const CONTACT_EMAIL = "PENDIENTE@ejemplo.com";
const LAST_UPDATED = "20 de diciembre de 2026";

export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 px-4 sm:px-6 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <article className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-10 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <header className="space-y-1">
          <Link href="/" className="text-blue-600 dark:text-blue-400 text-sm font-medium">
            ← Volver a Inverza
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white pt-2">
            Política de privacidad
          </h1>
          <p className="text-slate-500 dark:text-slate-400">Última actualización: {LAST_UPDATED}</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Qué datos guardamos</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Tu nombre y correo electrónico, para identificar tu cuenta.</li>
            <li>Tu contraseña, guardada solo como un código cifrado (hash); nadie puede leerla.</li>
            <li>La foto de perfil, si decides subir una.</li>
            <li>
              Lo que registras en la app: ingresos, gastos, categorías, metas de ahorro y
              recordatorios.
            </li>
          </ul>
          <p>No pedimos datos de tarjetas ni accedemos a tus cuentas bancarias.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Para qué los usamos</h2>
          <p>
            Solo para que la app funcione: mostrarte tus finanzas, tus reportes y tus recordatorios,
            y enviarte un correo cuando pides recuperar tu contraseña. No vendemos tus datos, no
            mostramos publicidad y no usamos herramientas de analítica ni rastreo.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Dónde se guardan</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>La base de datos está en Supabase.</li>
            <li>La app se sirve desde Cloudflare.</li>
            <li>Los correos de recuperación de contraseña se envían con Resend.</li>
            <li>
              En tu dispositivo se guarda la sesión (una cookie) y, si registras algo sin conexión,
              esos movimientos quedan en espera en el navegador hasta que vuelve la señal.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Tus opciones</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Puedes editar tu nombre y foto en Perfil.</li>
            <li>Puedes borrar todos tus ingresos y gastos desde Perfil.</li>
            <li>
              Puedes <strong>eliminar tu cuenta</strong> desde Perfil → Eliminar mi cuenta. Se borran
              para siempre tu cuenta y todos tus datos.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Contacto</h2>
          <p>
            Para cualquier pregunta sobre tus datos escribe a{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 dark:text-blue-400 underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
