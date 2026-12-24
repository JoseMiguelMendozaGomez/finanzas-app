"use client";

import type { WalletLite } from "@/features/wallets/balances";

export interface HistoryFilterValues {
  categoryId: string;
  walletId: string; // "" = todas, "none" = sin cuenta
  from: string;
  to: string;
  min: string;
  max: string;
}

export const EMPTY_FILTERS: HistoryFilterValues = { categoryId: "", walletId: "", from: "", to: "", min: "", max: "" };

export function countActiveFilters(f: HistoryFilterValues) {
  return Object.values(f).filter(Boolean).length;
}

const num = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : null);

/** ¿El movimiento pasa los filtros? Las fechas se comparan como texto AAAA-MM-DD. */
export function matchesFilters(
  t: { categoryId: string; walletId?: string | null; date: Date | string; amount: number },
  f: HistoryFilterValues
) {
  if (f.categoryId && t.categoryId !== f.categoryId) return false;
  if (f.walletId === "none" && t.walletId) return false;
  if (f.walletId && f.walletId !== "none" && t.walletId !== f.walletId) return false;
  const day = new Date(t.date).toISOString().slice(0, 10);
  if (f.from && day < f.from) return false;
  if (f.to && day > f.to) return false;
  const min = num(f.min);
  const max = num(f.max);
  if (min !== null && !Number.isNaN(min) && t.amount < min) return false;
  if (max !== null && !Number.isNaN(max) && t.amount > max) return false;
  return true;
}

const field =
  "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none";
const lbl = "text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block";

/** Filtros del historial: categoría, cuenta, rango de fechas y de montos. */
export default function HistoryFilters({
  value,
  onChange,
  categories,
  wallets,
}: {
  value: HistoryFilterValues;
  onChange: (v: HistoryFilterValues) => void;
  categories: { id: string; name: string }[];
  wallets: WalletLite[];
}) {
  const set = (k: keyof HistoryFilterValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...value, [k]: e.target.value });

  return (
    <div className="mb-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-3 gap-3">
      <div className="col-span-2 sm:col-span-1">
        <label htmlFor="f-category" className={lbl}>Categoría</label>
        <select id="f-category" value={value.categoryId} onChange={set("categoryId")} className={field}>
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      {wallets.length > 0 && (
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="f-wallet" className={lbl}>Cuenta</label>
          <select id="f-wallet" value={value.walletId} onChange={set("walletId")} className={field}>
            <option value="">Todas</option>
            <option value="none">Sin cuenta</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="f-from" className={lbl}>Desde</label>
        <input id="f-from" type="date" value={value.from} onChange={set("from")} className={field} />
      </div>
      <div>
        <label htmlFor="f-to" className={lbl}>Hasta</label>
        <input id="f-to" type="date" value={value.to} onChange={set("to")} className={field} />
      </div>
      <div>
        <label htmlFor="f-min" className={lbl}>Monto mínimo</label>
        <input id="f-min" inputMode="decimal" placeholder="0.00" value={value.min} onChange={set("min")} className={field} />
      </div>
      <div>
        <label htmlFor="f-max" className={lbl}>Monto máximo</label>
        <input id="f-max" inputMode="decimal" placeholder="0.00" value={value.max} onChange={set("max")} className={field} />
      </div>
      {countActiveFilters(value) > 0 && (
        <div className="col-span-2 sm:col-span-3">
          <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            Quitar filtros
          </button>
        </div>
      )}
    </div>
  );
}
