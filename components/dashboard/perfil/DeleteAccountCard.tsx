"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui";
import { deleteAccountAction, type ActionState } from "@/features/profile/actions";

const initialState: ActionState = {};

/**
 * Elimina la cuenta y todos sus datos. Pide la contraseña.
 * Si sale bien, el servidor cierra la sesión y lleva a la portada (/?cuenta=eliminada).
 */
export default function DeleteAccountCard() {
  const [state, formAction, isPending] = useActionState(deleteAccountAction, initialState);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-red-200 dark:border-red-900/60 shadow-sm p-6 sm:p-8 space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Eliminar mi cuenta
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Se borran para siempre tu cuenta y todos tus datos: movimientos, categorías,
          metas, recordatorios y foto de perfil. No se puede deshacer.
        </p>
      </div>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="py-2.5 px-6 bg-white dark:bg-slate-800 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold rounded-xl transition-colors"
        >
          Eliminar mi cuenta
        </button>
      ) : (
        <form action={formAction} className="space-y-4 max-w-sm">
          <Input
            id="deleteAccountPassword"
            name="password"
            label="Escribe tu contraseña para confirmar"
            type="password"
            autoComplete="current-password"
            autoFocus
            error={state.errors?.password?.[0]}
          />
          {state.message && (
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
              {isPending ? "Eliminando..." : "Sí, eliminar mi cuenta"}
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
