"use client";

import { useActionState, useEffect, useState } from "react";
import { Input } from "@/components/ui";
import {
  updateTransactionAction,
  type ActionState,
} from "@/features/transactions/actions";
import type { getCategories } from "@/features/transactions/queries";
import { FREQUENCY_LABELS, NOTIFY_OFFSET_LABELS } from "@/lib/utils/recurrence";
import { useFormFields } from "@/lib/hooks/useFormFields";
import type { WalletLite } from "@/features/wallets/balances";
import ReceiptInput from "./ReceiptInput";

type Categories = Awaited<ReturnType<typeof getCategories>>["categories"];

interface EditTransactionRowProps {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  date: Date;
  description: string | null;
  categoryId: string;
  isRecurring: boolean;
  recurrenceFrequency: string | null;
  notifyOffset: string | null;
  notes: string | null;
  walletId: string | null;
  wallets: WalletLite[];
  receiptVersion: number | null;
  /** Para avisar si el movimiento cambió en otra pestaña mientras se editaba. */
  updatedAt: Date;
  categories: Categories;
  onDone: () => void;
  onCancel: () => void;
}

const initialState: ActionState = {};

export default function EditTransactionRow({
  id,
  type,
  amount,
  date,
  description,
  categoryId,
  isRecurring,
  recurrenceFrequency,
  notifyOffset,
  notes,
  walletId,
  wallets,
  receiptVersion,
  updatedAt,
  categories,
  onDone,
  onCancel,
}: EditTransactionRowProps) {
  const [state, formAction, isPending] = useActionState(
    updateTransactionAction,
    initialState
  );
  const [notifyReminder, setNotifyReminder] = useState(Boolean(notifyOffset));

  // onDone() actualiza estado del componente padre (TransactionView), así
  // que a diferencia de un setState local, esto sí debe ir en un efecto.
  useEffect(() => {
    if (state.success) onDone();
  }, [state.success, onDone]);

  const dateValue = new Date(date).toISOString().slice(0, 10);
  const [values, handleChange] = useFormFields({
    amount: amount.toFixed(2),
    date: dateValue,
    description: description ?? "",
    notes: notes ?? "",
  });

  return (
    <form
      action={formAction}
      className="py-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 space-y-3"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={new Date(updatedAt).getTime()} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Input
          id={`edit-amount-${id}`}
          name="amount"
          label="Monto"
          type="text"
          inputMode="decimal"
          pattern="^[0-9]+([.,][0-9]{1,2})?$"
          value={values.amount}
          onChange={handleChange}
          size="sm"
          error={state.errors?.amount?.[0]}
        />
        <Input
          id={`edit-date-${id}`}
          name="date"
          label="Fecha"
          type="date"
          value={values.date}
          onChange={handleChange}
          size="sm"
          error={state.errors?.date?.[0]}
        />
        <div className="col-span-2">
          <label
            htmlFor={`edit-category-${id}`}
            className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block"
          >
            Categoría
          </label>
          <select
            id={`edit-category-${id}`}
            name="categoryId"
            defaultValue={categoryId}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Input
        id={`edit-description-${id}`}
        name="description"
        label="Descripción (opcional)"
        value={values.description}
        onChange={handleChange}
        size="sm"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {wallets.length > 0 && (
          <div>
            <label htmlFor={`edit-wallet-${id}`} className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
              Cuenta
            </label>
            <select
              id={`edit-wallet-${id}`}
              name="walletId"
              defaultValue={walletId ?? ""}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              <option value="">Sin cuenta</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className={wallets.length > 0 ? "" : "sm:col-span-2"}>
          <label htmlFor={`edit-notes-${id}`} className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
            Nota (opcional)
          </label>
          <textarea
            id={`edit-notes-${id}`}
            name="notes"
            rows={1}
            maxLength={500}
            value={values.notes}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
          />
          <p className={`text-xs mt-1 text-right ${values.notes.length >= 500 ? "text-red-600 dark:text-red-400 font-medium" : "text-slate-400 dark:text-slate-500"}`} aria-live="polite">
            {values.notes.length}/500{values.notes.length >= 500 ? " — llegaste al máximo" : ""}
          </p>
        </div>
      </div>

      <ReceiptInput id={`edit-receipt-${id}`} existingUrl={receiptVersion ? `/api/receipt/${id}?v=${receiptVersion}` : null} />

      <div className="space-y-2">
        <label className="flex items-center gap-2.5 cursor-pointer w-fit">
          <input
            type="checkbox"
            name="isRecurring"
            defaultChecked={isRecurring}
            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500"
          />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Este movimiento se repite
          </span>
        </label>
        <select
          name="recurrenceFrequency"
          defaultValue={recurrenceFrequency ?? "MONTHLY"}
          className="w-full max-w-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
        >
          {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {type === "EXPENSE" && (
        <div className="space-y-2">
          <label className="flex items-center gap-2.5 cursor-pointer w-fit">
            <input
              type="checkbox"
              name="notifyReminder"
              checked={notifyReminder}
              onChange={(e) => setNotifyReminder(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Recordarme este gasto por correo
            </span>
          </label>
          {notifyReminder && (
            <select
              name="notifyOffset"
              defaultValue={notifyOffset ?? "SAME_DAY_MORNING"}
              className="w-full max-w-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              {Object.entries(NOTIFY_OFFSET_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {state.message && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
        >
          {isPending ? "Guardando..." : "Guardar"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="py-2 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 text-sm font-medium rounded-xl transition-colors"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
