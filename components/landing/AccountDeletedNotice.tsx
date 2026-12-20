"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { clearQueuedTransactions } from "@/lib/offline/db";

/**
 * Aviso tras eliminar la cuenta (/?cuenta=eliminada). También vacía la cola de
 * movimientos sin conexión de este dispositivo, que ya no tiene a quién subirse.
 */
export default function AccountDeletedNotice() {
  const deleted = useSearchParams().get("cuenta") === "eliminada";

  useEffect(() => {
    if (deleted) void clearQueuedTransactions().catch(() => {});
  }, [deleted]);

  if (!deleted) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
    >
      <p className="max-w-md rounded-2xl bg-slate-900 px-5 py-3 text-sm text-white shadow-lg dark:bg-white dark:text-slate-900">
        Tu cuenta y todos tus datos fueron eliminados.
      </p>
    </div>
  );
}
