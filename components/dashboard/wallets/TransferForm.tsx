"use client";

import { useActionState, useEffect, useState } from "react";
import { Input } from "@/components/ui";
import { createTransferAction, type WalletActionState } from "@/features/wallets/actions";
import type { WalletLite } from "@/features/wallets/balances";
import { useFormFields } from "@/lib/hooks/useFormFields";
import { localDateInput } from "@/lib/utils/dates";
import { formatMoney } from "@/lib/format";

const initialState: WalletActionState = {};
const select =
  "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none";

export interface TransferPreset {
  fromWalletId?: string;
  toWalletId?: string;
  amount?: number;
  note?: string;
}

/** Pasar dinero entre cuentas. No cuenta como ingreso ni gasto. */
export default function TransferForm({
  wallets,
  balances = {},
  preset,
  onDone,
}: {
  wallets: WalletLite[];
  /** Saldo actual de cada cuenta (en tarjetas, negativo = deuda), para avisar antes de transferir. */
  balances?: Record<string, number>;
  preset?: TransferPreset;
  onDone: () => void;
}) {
  const [state, formAction, isPending] = useActionState(createTransferAction, initialState);
  const firstNonCard = wallets.find((w) => w.kind !== "CREDIT_CARD" && w.id !== preset?.toWalletId);
  const [from, setFrom] = useState(preset?.fromWalletId ?? firstNonCard?.id ?? wallets[0]?.id ?? "");
  const [to, setTo] = useState(preset?.toWalletId ?? wallets.find((w) => w.id !== from)?.id ?? "");
  const [values, handleChange, setValues] = useFormFields({
    amount: preset?.amount ? preset.amount.toFixed(2) : "",
    date: "",
    note: preset?.note ?? "",
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues((v) => (v.date ? v : { ...v, date: localDateInput() }));
  }, [setValues]);

  useEffect(() => {
    if (state.success) onDone();
  }, [state.success, onDone]);

  // Avisos (no bloquean): la cuenta de origen queda en negativo, o se paga más de lo que se debe.
  const amountNumber = Number(values.amount.replace(",", "."));
  const fromWallet = wallets.find((w) => w.id === from);
  const toWallet = wallets.find((w) => w.id === to);
  const warnings: string[] = [];
  if (amountNumber > 0 && fromWallet && fromWallet.kind !== "CREDIT_CARD") {
    const after = Math.round(((balances[from] ?? 0) - amountNumber) * 100) / 100;
    if (after < 0) warnings.push(`${fromWallet.name} quedará en -${formatMoney(-after)}.`);
  }
  if (amountNumber > 0 && toWallet?.kind === "CREDIT_CARD" && from !== to) {
    const debt = Math.max(0, -(balances[to] ?? 0));
    if (amountNumber > debt) warnings.push(`Pagas más de lo que debes: ${toWallet.name} quedará con ${formatMoney(amountNumber - debt)} a favor.`);
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="transfer-from" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
            Desde
          </label>
          <select id="transfer-from" name="fromWalletId" value={from} onChange={(e) => setFrom(e.target.value)} className={select}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          {state.errors?.fromWalletId && <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">{state.errors.fromWalletId[0]}</p>}
        </div>
        <div>
          <label htmlFor="transfer-to" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
            Hacia
          </label>
          <select id="transfer-to" name="toWalletId" value={to} onChange={(e) => setTo(e.target.value)} className={select}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          {state.errors?.toWalletId && <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">{state.errors.toWalletId[0]}</p>}
        </div>
        <Input
          id="transfer-amount"
          name="amount"
          label="Monto"
          inputMode="decimal"
          placeholder="0.00"
          value={values.amount}
          onChange={handleChange}
          error={state.errors?.amount?.[0]}
        />
        <Input
          id="transfer-date"
          name="date"
          label="Fecha"
          type="date"
          value={values.date}
          onChange={handleChange}
          error={state.errors?.date?.[0]}
        />
      </div>
      <Input
        id="transfer-note"
        name="note"
        label="Nota (opcional)"
        placeholder="Ej: Pago de la tarjeta"
        value={values.note}
        onChange={handleChange}
      />
      {warnings.map((w) => (
        <p key={w} className="text-sm text-amber-700 dark:text-amber-400" role="status">
          {w}
        </p>
      ))}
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
          {isPending ? "Guardando..." : "Transferir"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="py-2.5 px-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 font-medium rounded-xl transition-colors"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
