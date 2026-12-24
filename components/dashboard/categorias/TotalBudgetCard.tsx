"use client";

import { useActionState, useState } from "react";
import { setMonthlyBudgetAction, type BudgetActionState } from "@/features/budgets/actions";
import type { TotalBudgetProgress } from "@/features/budgets/progress";
import BudgetBar from "@/components/dashboard/BudgetBar";
import { formatMoney } from "@/lib/format";

const initialState: BudgetActionState = {};

/** Tope de gasto total del mes, aparte de los presupuestos por categoría. */
export default function TotalBudgetCard({ progress }: { progress: TotalBudgetProgress | null }) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useActionState(setMonthlyBudgetAction, initialState);
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.success) setEditing(false);
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Presupuesto total del mes</h2>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 shrink-0">
            {progress ? "Cambiar" : "+ Poner tope"}
          </button>
        )}
      </div>

      {editing ? (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="total-budget">Tope total del mes</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
            <input
              id="total-budget"
              name="amount"
              inputMode="decimal"
              autoFocus
              defaultValue={progress ? String(progress.budget) : ""}
              placeholder="0.00"
              className="w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-7 pr-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">al mes</span>
          <button type="submit" disabled={isPending} className="py-2 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60">
            {isPending ? "Guardando..." : "Guardar"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="py-2 px-3 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700">
            Cancelar
          </button>
          <p className="basis-full text-xs text-slate-400 dark:text-slate-500">Déjalo vacío o en 0 para quitarlo.</p>
          {(state.errors?.amount || state.message) && (
            <p className="basis-full text-xs text-red-600 dark:text-red-400">{state.errors?.amount?.[0] ?? state.message}</p>
          )}
        </form>
      ) : progress ? (
        <div>
          <BudgetBar item={{ ...progress, name: "Total del mes" }} />
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            <span className="money font-semibold">{formatMoney(progress.spent)}</span> de <span className="money">{formatMoney(progress.budget)}</span> gastado este mes
            {progress.status === "over" ? (
              <span className="text-red-600 dark:text-red-400 font-medium"> · te pasaste por <span className="money">{formatMoney(progress.spent - progress.budget)}</span></span>
            ) : (
              <span className="text-slate-400 dark:text-slate-500"> · quedan <span className="money">{formatMoney(progress.budget - progress.spent)}</span></span>
            )}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">Pon un tope para todo lo que gastas en el mes. Te avisamos al llegar al 80 %.</p>
      )}
    </div>
  );
}
