"use client";

import { useActionState, useState, useTransition } from "react";
import { Input } from "@/components/ui";
import {
  deleteOccurrenceAction,
  editOccurrenceAmountAction,
  type ActionState,
} from "@/features/transactions/actions";
import type { MonthOccurrence } from "@/features/transactions/recurrence";
import { formatMoney } from "@/lib/format";

interface DayOccurrenceRowProps {
  occurrence: MonthOccurrence;
}

const initialState: ActionState = {};

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function DayOccurrenceRow({
  occurrence,
}: DayOccurrenceRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const [state, formAction, isPending] = useActionState(
    editOccurrenceAmountAction,
    initialState
  );

  // onDone equivalente: cierra el modo edición al terminar con éxito. Es
  // estado local de este componente, así que se deriva en render en vez de
  // useEffect.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state.success) setEditing(false);
  }

  const { transaction, date, projected } = occurrence;
  const rowKey = `${transaction.id}-${date.getTime()}`;

  function remove(scope: "day" | "all") {
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteOccurrenceAction(transaction.id, toISODate(date), scope);
      if (result.message) setDeleteError(result.message);
      else setConfirmingDelete(false);
    });
  }

  if (confirmingDelete) {
    const btn = "py-1.5 px-3 text-xs font-semibold rounded-lg transition-colors disabled:opacity-60";
    return (
      <li className="py-2.5 border-b border-slate-50 dark:border-slate-700/50 last:border-0">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          ¿Borrar {transaction.type === "INCOME" ? "el ingreso" : "el gasto"} de {transaction.category.name} (
          <span className="money">{formatMoney(transaction.amount)}</span>)?
        </p>
        {transaction.isRecurring && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Se repite: puedes quitarlo solo de este día o borrar toda la serie.
          </p>
        )}
        {deleteError && (
          <p className="text-xs text-red-600 dark:text-red-400 mt-1" role="alert">
            {deleteError}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-2">
          {transaction.isRecurring ? (
            <>
              <button type="button" disabled={deleting} onClick={() => remove("day")} className={`${btn} bg-red-600 hover:bg-red-700 text-white`}>
                {deleting ? "Borrando..." : "Solo este día"}
              </button>
              <button type="button" disabled={deleting} onClick={() => remove("all")} className={`${btn} bg-white dark:bg-slate-800 border border-red-200 dark:border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10`}>
                Toda la serie
              </button>
            </>
          ) : (
            <button type="button" disabled={deleting} onClick={() => remove("all")} className={`${btn} bg-red-600 hover:bg-red-700 text-white`}>
              {deleting ? "Borrando..." : "Borrar"}
            </button>
          )}
          <button
            type="button"
            disabled={deleting}
            onClick={() => setConfirmingDelete(false)}
            className={`${btn} font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400`}
          >
            Cancelar
          </button>
        </div>
      </li>
    );
  }

  if (editing) {
    return (
      <li className="py-2.5 border-b border-slate-50 last:border-0">
        <form action={formAction} className="space-y-2">
          <input type="hidden" name="transactionId" value={transaction.id} />
          <input type="hidden" name="occurrenceDate" value={toISODate(date)} />
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-600 dark:text-slate-400 flex-1 truncate">
              {transaction.category.name}
            </span>
            <Input
              id={`occ-amount-${rowKey}`}
              name="amount"
              type="text"
              inputMode="decimal"
              pattern="^[0-9]+([.,][0-9]{1,2})?$"
              defaultValue={transaction.amount.toFixed(2)}
              size="sm"
              className="w-28"
              error={state.errors?.amount?.[0]}
            />
          </div>
          {transaction.isRecurring && (
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Esto solo cambia el monto de este día — los demás meses de esta
              recurrencia no se ven afectados.
            </p>
          )}
          {state.message && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {state.message}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {isPending ? "Guardando..." : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 text-xs font-medium rounded-lg transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 text-sm py-1">
      <span className="text-slate-600 dark:text-slate-400 min-w-0 truncate">
        {transaction.category.name}
        {projected && (
          <span className="ml-2 text-xs text-slate-400 dark:text-slate-500 italic">
            (proyectado)
          </span>
        )}
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`font-semibold ${
            transaction.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
          } ${projected ? "opacity-60" : ""}`}
        >
          {transaction.type === "INCOME" ? "+" : "-"}
          <span className="money">{formatMoney(transaction.amount)}</span>
        </span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="w-6 h-6 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          aria-label={`Editar monto de ${transaction.category.name} del ${toISODate(date)}`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          className="w-6 h-6 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          aria-label={`Borrar ${transaction.category.name} del ${toISODate(date)}`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </li>
  );
}
