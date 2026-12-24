"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/lib/monitoring/report-client-error";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error), [error]);

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Algo salió mal</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">
          Ya nos llegó el aviso del error. Tus datos están a salvo; intenta de nuevo en un momento.
        </p>
        {error.digest && <p className="mt-2 text-xs text-slate-400">Código: {error.digest}</p>}
        <div className="mt-6 flex gap-3 justify-center">
          <button
            type="button"
            onClick={reset}
            className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            Reintentar
          </button>
          <Link
            href="/dashboard"
            className="py-2.5 px-5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
