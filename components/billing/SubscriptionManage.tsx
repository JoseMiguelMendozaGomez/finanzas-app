"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { portalUrlAction, resumeSubscriptionAction } from "@/features/billing/actions";

/** Botones del portal de Paddle (cambiar tarjeta, recibos) y «seguir» si había pedido cancelar. */
export default function SubscriptionManage({ cancelScheduled }: { cancelScheduled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function openPortal(kind: "payment" | "overview") {
    setError(null);
    startTransition(async () => {
      const r = await portalUrlAction(kind);
      if (r.ok) window.location.href = r.url;
      else setError(r.message);
    });
  }

  function resume() {
    setError(null);
    startTransition(async () => {
      const r = await resumeSubscriptionAction();
      if (r.ok) router.refresh();
      else setError(r.message);
    });
  }

  const row =
    "w-full flex items-center justify-between py-3.5 text-sm text-slate-800 dark:text-slate-100 disabled:opacity-60";

  return (
    <div className="space-y-4">
      {cancelScheduled && (
        <button
          type="button"
          data-resume
          onClick={resume}
          disabled={pending}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
        >
          Seguir con Inverza
        </button>
      )}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm px-5 divide-y divide-slate-100 dark:divide-slate-700">
        <button type="button" data-portal="payment" className={row} disabled={pending} onClick={() => openPortal("payment")}>
          Cambiar tarjeta <span aria-hidden="true" className="text-slate-400">›</span>
        </button>
        <button type="button" data-portal="overview" className={row} disabled={pending} onClick={() => openPortal("overview")}>
          Recibos y facturas <span aria-hidden="true" className="text-slate-400">›</span>
        </button>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
