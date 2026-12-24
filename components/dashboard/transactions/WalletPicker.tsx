"use client";

import { WALLET_KIND_LABELS, type WalletLite } from "@/features/wallets/balances";
import WalletIcon from "@/components/dashboard/wallets/WalletIcon";

/** Chips para elegir la cuenta del movimiento. Envía `walletId` en el formulario. */
export default function WalletPicker({
  wallets,
  value,
  onChange,
  label = "Cuenta",
}: {
  wallets: WalletLite[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  if (wallets.length === 0) return null;
  return (
    <div>
      <input type="hidden" name="walletId" value={value} readOnly />
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">{label}</span>
      <div className="flex flex-wrap gap-2">
        {[{ id: "", name: "Sin cuenta", kind: null }, ...wallets].map((w) => {
          const active = value === w.id;
          return (
            <button
              key={w.id || "none"}
              type="button"
              onClick={() => onChange(w.id)}
              aria-pressed={active}
              title={w.kind ? WALLET_KIND_LABELS[w.kind] : undefined}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              {w.kind && <WalletIcon kind={w.kind} className="w-4 h-4" />}
              {w.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
