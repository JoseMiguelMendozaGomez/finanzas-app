"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cancelSubscriptionAction } from "@/features/billing/actions";

const REASONS = [
  { id: "caro", label: "Me sale caro" },
  { id: "no-la-uso", label: "No la uso lo suficiente" },
  { id: "falta-algo", label: "Le falta algo que necesito" },
  { id: "otra-app", label: "Voy a usar otra app" },
  { id: "otro", label: "Otro motivo" },
];

/** Paso final de cancelar: motivo opcional, «seguir» como opción principal y cancelar al final. */
export default function CancelFlow({ accessUntil }: { accessUntil: string }) {
  const router = useRouter();
  const [reason, setReason] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    setError(null);
    startTransition(async () => {
      const r = await cancelSubscriptionAction(reason);
      if (r.ok) {
        router.replace("/perfil/suscripcion");
        router.refresh();
      } else setError(r.message);
    });
  }

  return (
    <div className="space-y-5">
      <fieldset className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
        <legend className="sr-only">Motivo</legend>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 mb-3">¿Por qué te vas? (opcional)</p>
        <div className="space-y-2">
          {REASONS.map((r) => (
            <label key={r.id} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-blue-600" />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Link href="/dashboard" data-keep className="block text-center w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold">
        Seguir con Inverza
      </Link>
      <button
        type="button"
        data-confirm-cancel
        onClick={cancel}
        disabled={pending}
        className="w-full py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? "Cancelando…" : "Cancelar de todas formas"}
      </button>
      <p className="text-xs text-center text-slate-500 dark:text-slate-400">
        Si cancelas, sigues con todo hasta el {accessUntil} y no se te vuelve a cobrar.
      </p>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
