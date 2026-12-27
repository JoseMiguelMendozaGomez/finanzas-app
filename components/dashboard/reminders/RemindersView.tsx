"use client";

import { useActionState, useState } from "react";
import { PageHeader, Input } from "@/components/ui";
import {
  createReminderAction,
  type ActionState,
} from "@/features/reminders/actions";
import ReminderRow from "./ReminderRow";
import type { DayParts } from "@/lib/utils/timezone";
import type { getReminders } from "@/features/reminders/queries";
import { FREQUENCY_LABELS } from "@/lib/utils/recurrence";
import { useFormFields } from "@/lib/hooks/useFormFields";

interface RemindersViewProps {
  reminders: Awaited<ReturnType<typeof getReminders>>;
  /** Hoy en la zona horaria de la persona. */
  today: DayParts;
}

const initialState: ActionState = {};

export default function RemindersView({ reminders, today }: RemindersViewProps) {
  const [state, formAction, isPending] = useActionState(
    createReminderAction,
    initialState
  );
  const [creating, setCreating] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [values, handleChange] = useFormFields({
    title: "",
    description: "",
    dueDate: "",
  });

  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state.success) setCreating(false);
  }

  const pending = reminders.filter((r) => r.status === "PENDING");
  const paid = reminders.filter((r) => r.status === "PAID");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recordatorios"
        description="Tus alertas de pago y fechas financieras importantes."
        actions={[
          creating
            ? undefined
            : {
                label: "+ Nuevo recordatorio",
                onClick: () => setCreating(true),
              },
        ]}
      />

      {creating && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
          <form action={formAction} className="space-y-4">
            <Input
              id="reminder-title"
              name="title"
              label="Título"
              placeholder="Ej: Pago de tarjeta de crédito"
              value={values.title}
              onChange={handleChange}
              error={state.errors?.title?.[0]}
            />
            <Input
              id="reminder-description"
              name="description"
              label="Descripción (opcional)"
              placeholder="Ej: Corte el día 15"
              value={values.description}
              onChange={handleChange}
            />
            <Input
              id="reminder-dueDate"
              name="dueDate"
              label="Fecha límite"
              type="date"
              value={values.dueDate}
              onChange={handleChange}
              error={state.errors?.dueDate?.[0]}
            />

            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer w-fit">
                <input
                  type="checkbox"
                  name="isRecurring"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Este recordatorio se repite
                </span>
              </label>

              {isRecurring && (
                <div className="max-w-xs">
                  <label
                    htmlFor="reminder-recurrenceFrequency"
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 block"
                  >
                    Frecuencia
                  </label>
                  <select
                    id="reminder-recurrenceFrequency"
                    name="recurrenceFrequency"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    defaultValue="MONTHLY"
                  >
                    {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {state.errors?.recurrenceFrequency && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                      {state.errors.recurrenceFrequency[0]}
                    </p>
                  )}
                </div>
              )}
            </div>

            {state.message && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {state.message}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isPending}
                className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {isPending ? "Creando..." : "Crear recordatorio"}
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="py-2.5 px-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 font-medium rounded-xl transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {reminders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Todavía no tienes recordatorios. Crea el primero para no olvidar
            un pago importante.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
              Pendientes {pending.length > 0 ? `(${pending.length})` : ""}
            </h2>
            {pending.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No hay recordatorios pendientes.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {pending.map((r) => (
                  <ReminderRow key={r.id} reminder={r} today={today} />
                ))}
              </ul>
            )}
          </div>

          {paid.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
                Pagados ({paid.length})
              </h2>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {paid.map((r) => (
                  <ReminderRow key={r.id} reminder={r} today={today} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
