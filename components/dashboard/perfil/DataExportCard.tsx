"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { exportMyDataAction } from "@/features/profile/export";
import { saveOrShare } from "@/lib/export/save";

/** "Descargar mis datos": una copia completa en JSON (acceso y portabilidad). */
export default function DataExportCard() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function download() {
    setMessage(null);
    startTransition(async () => {
      const result = await exportMyDataAction();
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      await saveOrShare(new Blob([result.json], { type: "application/json" }), result.fileName);
      setMessage({ ok: true, text: "Listo. Te enviamos un correo como aviso de seguridad." });
    });
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">Descargar mis datos</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Una copia de todo lo que Inverza guarda de ti: tu cuenta, cuentas y tarjetas, categorías, movimientos,
          transferencias, metas, recordatorios y reglas. Es un archivo JSON que puedes guardar o llevar a otra app.
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          No incluye tu contraseña ni las fotos. Para abrir tus movimientos en Excel, usa el CSV de{" "}
          <Link href="/reportes" className="underline">Reportes</Link>.
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={download}
        className="py-2.5 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? "Preparando tu copia..." : "Descargar mis datos"}
      </button>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`text-sm ${message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
