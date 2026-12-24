"use client";

import Link from "next/link";
import { useTransition } from "react";
import { acceptTermsAction } from "@/features/auth/actions";

/** Aviso único para cuentas creadas antes de que existieran los términos. */
export default function TermsNotice() {
  const [pending, startTransition] = useTransition();
  return (
    <div className="mb-6 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between" role="region" aria-label="Términos actualizados">
      <p className="text-sm text-slate-700 dark:text-slate-200">
        Publicamos nuestros{" "}
        <Link href="/terminos" className="font-semibold text-blue-700 dark:text-blue-300 underline">Términos y condiciones</Link>{" "}
        y actualizamos la{" "}
        <Link href="/privacidad" className="font-semibold text-blue-700 dark:text-blue-300 underline">Política de privacidad</Link>.
        Recuerda: Inverza te ayuda a ordenarte, pero no da asesoría financiera.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => acceptTermsAction())}
        className="shrink-0 py-2 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Guardando..." : "Entendido, acepto"}
      </button>
    </div>
  );
}
