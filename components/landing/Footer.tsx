import Link from "next/link";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-slate-400 dark:text-slate-500 py-10 px-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Logo / Nombre */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
            <svg
              className="w-4 h-4 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
              />
            </svg>
          </div>
          <span className="text-white font-semibold">Inverza</span>
        </div>

        {/* Centro */}
        <p className="text-sm text-center">
          <Link href="/terminos" className="underline hover:text-white">
            Términos
          </Link>{" "}
          ·{" "}
          <Link href="/privacidad" className="underline hover:text-white">
            Privacidad
          </Link>{" "}
          ·{" "}
          <Link href="/instalar" className="underline hover:text-white">
            Usar como App
          </Link>
        </p>

        {/* Año */}
        <p className="text-sm">© {currentYear}</p>
      </div>
      <p className="max-w-6xl mx-auto mt-6 text-xs text-center text-slate-500">
        Inverza es una herramienta para organizar tus finanzas personales. No es un banco ni ofrece asesoría
        financiera, legal ni fiscal.
      </p>
    </footer>
  );
}
