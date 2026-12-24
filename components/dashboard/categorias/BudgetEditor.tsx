"use client";

import { useActionState, useState } from "react";
import { setBudgetAction, type BudgetActionState } from "@/features/budgets/actions";
import type { BudgetProgressItem } from "@/features/budgets/progress";
import BudgetBar from "@/components/dashboard/BudgetBar";
import { formatMoney } from "@/lib/format";

const initialState: BudgetActionState = {};

interface BudgetEditorProps {
  categoryId: string;
  /** Progreso del mes si la categoría ya tiene presupuesto. */
  progress: BudgetProgressItem | null;
}

/** Presupuesto mensual de una categoría de gasto: barra de progreso + formulario en línea. */
export default function BudgetEditor({ categoryId, progress }: BudgetEditorProps) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useActionState(setBudgetAction, initialState);

  // Cierra el formulario cuando la acción termina bien (derivado en render, como CategoryRow).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.success) setEditing(false);
  }

  if (editing) {
    return (
      <form action={formAction} className="mt-2 ml-12 flex flex-wrap items-center gap-2">
        <input type="hidden" name="categoryId" value={categoryId} />
        <label className="sr-only" htmlFor={`budget-${categoryId}`}>Presupuesto mensual</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
          <input
            id={`budget-${categoryId}`}
            name="amount"
            inputMode="decimal"
            autoFocus
            defaultValue={progress ? String(progress.budget) : ""}
            placeholder="0.00"
            className="w-32 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-7 pr-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">al mes</span>
        <button
          type="submit"
          disabled={isPending}
          className="py-2 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
        >
          {isPending ? "Guardando..." : "Guardar"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="py-2 px-3 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700"
        >
          Cancelar
        </button>
        <p className="basis-full text-xs text-slate-400 dark:text-slate-500">
          Déjalo vacío o en 0 para quitar el presupuesto.
        </p>
        {(state.errors?.amount || state.message) && (
          <p className="basis-full text-xs text-red-600 dark:text-red-400">
            {state.errors?.amount?.[0] ?? state.message}
          </p>
        )}
      </form>
    );
  }

  if (!progress) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="mt-1 ml-12 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700"
      >
        + Poner presupuesto mensual
      </button>
    );
  }

  return (
    <div className="mt-2 ml-12">
      <BudgetBar item={progress} />
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="money">{formatMoney(progress.spent)}</span> de <span className="money">{formatMoney(progress.budget)}</span> este mes
        </p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 shrink-0"
        >
          Cambiar
        </button>
      </div>
    </div>
  );
}
