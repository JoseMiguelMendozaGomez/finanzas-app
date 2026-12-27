"use client";

import { useActionState } from "react";
import { resendVerificationAction, type ResendState } from "@/features/verify/actions";

/** Aviso mientras el correo no esté confirmado (sin confirmar no se envían recordatorios). */
export default function VerifyEmailNotice({ email }: { email: string }) {
  const [state, action, pending] = useActionState<ResendState>(resendVerificationAction, {});
  return (
    <div role="region" aria-label="Confirma tu correo" className="mb-6 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
      <p className="text-sm text-slate-700 dark:text-slate-200">
        <strong>Confirma tu correo.</strong> Te enviamos un enlace a <span className="break-all">{email}</span>. Sin
        confirmarlo no te llegarán los recordatorios.
        {state.message && <span className="block mt-1 text-amber-800 dark:text-amber-300" role="status">{state.message}</span>}
      </p>
      <form action={action}>
        <button type="submit" disabled={pending} className="shrink-0 py-2 px-4 rounded-xl border border-amber-300 dark:border-amber-500/40 text-sm font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/20 disabled:opacity-60">
          {pending ? "Enviando..." : "Reenviar enlace"}
        </button>
      </form>
    </div>
  );
}
