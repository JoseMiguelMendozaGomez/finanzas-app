"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmEmailAction, type VerifyState } from "@/features/verify/actions";

export default function ConfirmEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(confirmEmailAction, {});
  if (state.ok) {
    return (
      <div className="text-center space-y-4">
        <p className="text-emerald-700 dark:text-emerald-400 font-medium" role="status">¡Listo! Tu correo quedó confirmado.</p>
        <Link href="/dashboard" className="inline-block py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold">
          Ir a Inverza
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4 text-center">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-slate-600 dark:text-slate-400">Pulsa el botón para confirmar que este correo es tuyo.</p>
      {state.error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60">
        {pending ? "Confirmando..." : "Confirmar mi correo"}
      </button>
    </form>
  );
}
