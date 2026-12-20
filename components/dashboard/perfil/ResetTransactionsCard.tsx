"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui";
import {
  resetTransactionsAction,
  type ActionState,
} from "@/features/profile/actions";
import { clearQueuedTransactions } from "@/lib/offline/db";

interface ResetTransactionsCardProps {
  /** Cuántos ingresos y gastos tiene hoy el usuario. */
  transactionCount: number;
  /** Recordatorios vinculados a un movimiento (se borran con él). */
  linkedReminderCount: number;
}

const initialState: ActionState = {};

/**
 * "Zona de peligro" de Perfil: borra todos los ingresos y gastos para empezar de cero.
 * Pide la contraseña antes de borrar.
 */
export default function ResetTransactionsCard({
  transactionCount,
  linkedReminderCount,
}: ResetTransactionsCardProps) {
  const [state, formAction, isPending] = useActionState(
    resetTransactionsAction,
    initialState
  );
  const [confirming, setConfirming] = useState(false);

  // Al terminar bien: cerrar la confirmación y vaciar la cola sin conexión, para que
  // movimientos guardados en este dispositivo no reaparezcan después del borrado.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state.success) {
      setConfirming(false);
      void clearQueuedTransactions().catch(() => {});
    }
  }

  const nothingToDelete = transactionCount === 0;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-red-200 dark:border-red-900/60 shadow-sm p-6 sm:p-8 space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-red-700 dark:text-red-400">
          Zona de peligro
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Acciones que no se pueden deshacer.
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Borrar todos mis ingresos y gastos
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tus cuentas vuelven a cero. Se conservan tus categorías, metas y
          recordatorios.
          {linkedReminderCount > 0 &&
            (linkedReminderCount === 1
              ? " También se borra 1 recordatorio vinculado a esos movimientos."
              : ` También se borran ${linkedReminderCount} recordatorios vinculados a esos movimientos.`)}
        </p>
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {nothingToDelete
            ? "No tienes movimientos registrados."
            : transactionCount === 1
              ? "Se borrará 1 movimiento."
              : `Se borrarán ${transactionCount} movimientos.`}
        </p>
      </div>

      {state.success && state.message && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400" role="status">
          {state.message}
        </p>
      )}

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={nothingToDelete}
          className="py-2.5 px-6 bg-white dark:bg-slate-800 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Borrar todos mis movimientos
        </button>
      ) : (
        <form action={formAction} className="space-y-4 max-w-sm">
          <Input
            id="resetPassword"
            name="password"
            label="Escribe tu contraseña para confirmar"
            type="password"
            autoComplete="current-password"
            autoFocus
            error={state.errors?.password?.[0]}
          />
          {!state.success && state.message && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {state.message}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="py-2.5 px-6 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
            >
              {isPending ? "Borrando..." : "Sí, borrar todo"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={isPending}
              className="py-2.5 px-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium rounded-xl transition-colors disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
