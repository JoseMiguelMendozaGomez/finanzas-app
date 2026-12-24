"use client";

import { useActionState, useState } from "react";
import { createRuleAction, deleteRuleAction, type RuleActionState } from "@/features/rules/actions";
import type { RuleItem } from "@/features/rules/queries";
import { CategoryIcon } from "@/components/ui";
import type { CategoryIconName } from "@/features/transactions/default-categories";

const initialState: RuleActionState = {};
const field =
  "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none";

/** Reglas automáticas: "si la descripción dice X, usar la categoría Y". */
export default function RulesSection({
  rules,
  categories,
}: {
  rules: RuleItem[];
  categories: { id: string; name: string; type: "INCOME" | "EXPENSE" }[];
}) {
  const [adding, setAdding] = useState(false);
  const [state, formAction, isPending] = useActionState(createRuleAction, initialState);
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.success) setAdding(false);
  }
  const expense = categories.filter((c) => c.type === "EXPENSE");
  const income = categories.filter((c) => c.type === "INCOME");

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3 mb-1">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Reglas automáticas</h2>
        {!adding && categories.length > 0 && (
          <button type="button" onClick={() => setAdding(true)} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 shrink-0">
            + Nueva regla
          </button>
        )}
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
        Si la descripción contiene la palabra, la categoría se elige sola al registrar o al importar.
      </p>

      {adding && (
        <form action={formAction} className="mb-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <div>
            <label htmlFor="rule-keyword" className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">Si la descripción dice</label>
            <input id="rule-keyword" name="keyword" placeholder='Ej: "uber"' autoFocus className={field} />
            {state.errors?.keyword && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{state.errors.keyword[0]}</p>}
          </div>
          <div>
            <label htmlFor="rule-category" className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">Usar la categoría</label>
            <select id="rule-category" name="categoryId" defaultValue="" className={field}>
              <option value="" disabled>Elige una</option>
              {expense.length > 0 && (
                <optgroup label="Gastos">
                  {expense.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              )}
              {income.length > 0 && (
                <optgroup label="Ingresos">
                  {income.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              )}
            </select>
            {state.errors?.categoryId && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{state.errors.categoryId[0]}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" disabled={isPending} className="py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60">
              {isPending ? "Guardando..." : "Guardar"}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="py-2 px-3 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700">
              Cancelar
            </button>
          </div>
          {state.message && <p className="sm:col-span-3 text-xs text-red-600 dark:text-red-400">{state.message}</p>}
        </form>
      )}

      {rules.length === 0 ? (
        !adding && <p className="text-sm text-slate-400 dark:text-slate-500">Todavía no tienes reglas. Ejemplo: &quot;uber&quot; → Transporte.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {rules.map((r) => (
            <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
              <p className="text-sm text-slate-700 dark:text-slate-200 min-w-0 flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700">{r.keyword}</span>
                <span className="text-slate-400">→</span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CategoryIcon name={(r.categoryIcon as CategoryIconName) ?? "other"} className="w-4 h-4" />
                  {r.categoryName}
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500">({r.categoryType === "INCOME" ? "ingreso" : "gasto"})</span>
              </p>
              <button
                type="button"
                onClick={() => deleteRuleAction(r.id)}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors shrink-0"
                aria-label={`Eliminar regla ${r.keyword}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
