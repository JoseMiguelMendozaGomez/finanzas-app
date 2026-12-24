"use client";

import { useActionState, useEffect, useState } from "react";
import { Input } from "@/components/ui";
import { saveWalletAction, type WalletActionState } from "@/features/wallets/actions";
import { WALLET_KIND_LABELS, type WalletKindValue, type WalletLite } from "@/features/wallets/balances";
import { useFormFields } from "@/lib/hooks/useFormFields";
import WalletIcon from "./WalletIcon";

const initialState: WalletActionState = {};
const KINDS: WalletKindValue[] = ["CASH", "BANK", "SAVINGS", "CREDIT_CARD"];

/** Crear o editar una cuenta. En tarjetas pide límite, día de corte y día de pago. */
export default function WalletForm({ wallet, onDone }: { wallet?: WalletLite; onDone: () => void }) {
  const [state, formAction, isPending] = useActionState(saveWalletAction, initialState);
  const [kind, setKind] = useState<WalletKindValue>(wallet?.kind ?? "BANK");
  const isCard = kind === "CREDIT_CARD";
  const editing = Boolean(wallet);
  const startBalance = wallet ? (wallet.kind === "CREDIT_CARD" ? -wallet.initialBalance : wallet.initialBalance) : null;
  const [values, handleChange] = useFormFields({
    name: wallet?.name ?? "",
    balance: startBalance != null ? startBalance.toFixed(2) : "",
    creditLimit: wallet?.creditLimit != null ? wallet.creditLimit.toFixed(2) : "",
    statementDay: wallet?.statementDay ? String(wallet.statementDay) : "",
    paymentDay: wallet?.paymentDay ? String(wallet.paymentDay) : "",
  });

  useEffect(() => {
    if (state.success) onDone();
  }, [state.success, onDone]);

  const balanceLabel = isCard
    ? editing ? "Deuda al empezar a usarla en Inverza" : "Lo que debes hoy"
    : editing ? "Saldo inicial" : "Saldo actual";

  return (
    <form action={formAction} className="space-y-4">
      {wallet && <input type="hidden" name="id" value={wallet.id} />}
      <input type="hidden" name="kind" value={kind} />

      <div>
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Tipo</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
                kind === k
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <WalletIcon kind={k} className="w-4 h-4 shrink-0" />
              <span className="truncate">{WALLET_KIND_LABELS[k]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id={`wallet-name-${wallet?.id ?? "new"}`}
          name="name"
          label="Nombre"
          placeholder={isCard ? "Ej: Visa Banco General" : "Ej: Cuenta de ahorros"}
          value={values.name}
          onChange={handleChange}
          error={state.errors?.name?.[0]}
        />
        <Input
          id={`wallet-balance-${wallet?.id ?? "new"}`}
          name="balance"
          label={balanceLabel}
          inputMode="decimal"
          placeholder="0.00"
          value={values.balance}
          onChange={handleChange}
          hint={editing ? "Los movimientos y transferencias se suman a partir de aquí." : undefined}
          error={state.errors?.balance?.[0]}
        />
      </div>

      {isCard && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            id={`wallet-limit-${wallet?.id ?? "new"}`}
            name="creditLimit"
            label="Límite (opcional)"
            inputMode="decimal"
            placeholder="0.00"
            value={values.creditLimit}
            onChange={handleChange}
            error={state.errors?.creditLimit?.[0]}
          />
          <Input
            id={`wallet-statement-${wallet?.id ?? "new"}`}
            name="statementDay"
            label="Día de corte"
            inputMode="numeric"
            placeholder="Ej: 15"
            value={values.statementDay}
            onChange={handleChange}
            error={state.errors?.statementDay?.[0]}
          />
          <Input
            id={`wallet-payment-${wallet?.id ?? "new"}`}
            name="paymentDay"
            label="Día de pago"
            inputMode="numeric"
            placeholder="Ej: 5"
            value={values.paymentDay}
            onChange={handleChange}
            hint="Te creamos un recordatorio cada mes."
            error={state.errors?.paymentDay?.[0]}
          />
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
          className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
        >
          {isPending ? "Guardando..." : editing ? "Guardar cambios" : "Crear cuenta"}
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
