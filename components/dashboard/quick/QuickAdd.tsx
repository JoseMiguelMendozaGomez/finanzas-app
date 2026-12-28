"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CategoryIcon } from "@/components/ui";
import { createTransactionAction } from "@/features/transactions/actions";
import { undoQuickAddAction } from "@/features/quick/actions";
import { queueTransaction, removeQueuedTransaction } from "@/lib/offline/db";
import { localDateInput } from "@/lib/utils/dates";
import { formatMoney } from "@/lib/format";
import type { Favorite } from "@/features/quick/favorites";
import type { CategoryIconName } from "@/features/transactions/default-categories";

interface Cat {
  id: string;
  name: string;
  icon: string | null;
}

interface Props {
  favorites: Favorite[];
  categories: Cat[];
  suggestions: { name: string; icon: string }[];
}

interface Toast {
  text: string;
  error?: boolean;
  undo?: () => Promise<void>;
}

/** Lo que se va a guardar: un favorito, o el monto del teclado con una categoría. */
interface Entry {
  amount: string;
  description: string;
  walletId: string | null;
  categoryId?: string;
  newCategory?: { name: string; icon: string };
  label: string;
}

const icon = (name: string | null) => (name ?? "other") as CategoryIconName;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];

/** Monto que escribe el teclado: hasta 2 decimales y 9 cifras enteras. */
function pressKey(current: string, key: string): string {
  if (key === "⌫") return current.slice(0, -1);
  if (key === ".") return current.includes(".") ? current : (current || "0") + ".";
  const next = current === "0" ? key : current + key;
  const [int, dec] = next.split(".");
  if (int.length > 9 || (dec && dec.length > 2)) return current;
  return next;
}

export default function QuickAdd({ favorites, categories, suggestions }: Props) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  // Al editar un favorito se conservan su categoría y su cuenta.
  const [preset, setPreset] = useState<{ categoryId: string; walletId: string | null } | null>(null);
  const [pending, setPending] = useState(false);
  // Tras cargar un favorito con el lápiz, el primer número escrito reemplaza el monto.
  const [fresh, setFresh] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keypadRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function show(t: Toast) {
    setToast(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), t.error ? 5000 : 7000);
  }

  async function save(entry: Entry) {
    if (pending) return;
    const value = Number(entry.amount);
    if (!(value > 0)) {
      show({ text: "Escribe el monto primero.", error: true });
      return;
    }
    setPending(true);
    const date = localDateInput();
    const done = () => {
      setAmount("");
      setDescription("");
      setPreset(null);
      setFresh(false);
    };

    // Sin señal: a la cola de siempre (solo categorías que ya existen).
    const queue = async () => {
      if (!entry.categoryId) {
        show({ text: "Sin señal solo puedes usar tus categorías.", error: true });
        return;
      }
      const cat = categories.find((c) => c.id === entry.categoryId);
      const record = await queueTransaction({
        type: "EXPENSE",
        amount: entry.amount,
        date,
        description: entry.description,
        categoryId: entry.categoryId,
        categoryName: cat?.name ?? "Categoría",
        categoryIcon: cat?.icon ?? null,
        walletId: entry.walletId ?? undefined,
        isRecurring: false,
      });
      done();
      show({
        text: `Guardado sin señal: ${entry.label} ${formatMoney(value)}`,
        undo: async () => {
          await removeQueuedTransaction(record.localId);
        },
      });
    };

    try {
      if (!navigator.onLine) {
        await queue();
        return;
      }
      const clientId = crypto.randomUUID();
      const fd = new FormData();
      fd.set("amount", entry.amount);
      fd.set("date", date);
      fd.set("description", entry.description);
      fd.set("isRecurring", "off");
      fd.set("clientId", clientId);
      if (entry.walletId) fd.set("walletId", entry.walletId);
      if (entry.categoryId) fd.set("categoryId", entry.categoryId);
      else if (entry.newCategory) {
        fd.set("newCategoryName", entry.newCategory.name);
        fd.set("newCategoryIcon", entry.newCategory.icon);
      }
      let result;
      try {
        result = await createTransactionAction("EXPENSE", {}, fd);
      } catch {
        await queue(); // se cayó la señal a mitad del envío
        return;
      }
      if (result.errors || result.message) {
        const reason = Object.values(result.errors ?? {}).flat()[0] ?? result.message ?? "No se pudo guardar.";
        show({ text: reason, error: true });
        return;
      }
      done();
      show({
        text: `Anotado: ${entry.label} ${formatMoney(value)}`,
        undo: async () => {
          const { ok } = await undoQuickAddAction(clientId);
          if (!ok) throw new Error("undo");
        },
      });
    } finally {
      setPending(false);
    }
  }

  async function undo() {
    const t = toast;
    if (!t?.undo) return;
    setToast(null);
    try {
      await t.undo();
      show({ text: "Listo, se deshizo." });
    } catch {
      show({ text: "No se pudo deshacer. Bórralo desde Resumen.", error: true });
    }
  }

  function edit(f: Favorite) {
    setAmount(f.amount.toFixed(2).replace(/\.00$/, ""));
    setDescription(f.description);
    setPreset({ categoryId: f.categoryId, walletId: f.walletId });
    setFresh(true);
    keypadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const shown = amount ? formatMoney(Number(amount)) : formatMoney(0);
  const label = (fallback: string) => description.trim() || fallback;

  return (
    <div className="max-w-lg mx-auto pb-28">
      <div className="flex items-baseline justify-between gap-3 mb-5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Anotar rápido</h1>
        <Link href="/dashboard?vista=gasto" className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0">
          Más opciones
        </Link>
      </div>

      <section aria-labelledby="fav-title">
        <h2 id="fav-title" className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
          Tus frecuentes
        </h2>
        {favorites.length === 0 ? (
          <p data-favorites-empty className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 px-4 py-4 text-sm text-slate-500 dark:text-slate-400">
            Cuando repitas un gasto (el café, el taxi), aparecerá aquí para anotarlo con un toque.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5" data-favorites>
            {favorites.map((f) => (
              <li key={f.key} className="relative">
                <button
                  type="button"
                  data-favorite={f.label}
                  disabled={pending}
                  onClick={() =>
                    save({
                      amount: f.amount.toFixed(2),
                      description: f.description,
                      walletId: f.walletId,
                      categoryId: f.categoryId,
                      label: f.label,
                    })
                  }
                  className="w-full h-full text-left rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3.5 pr-10 py-3 shadow-sm active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    <CategoryIcon name={icon(f.categoryIcon)} className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{f.categoryName}</span>
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">{f.label}</span>
                  <span className="mt-0.5 block text-base font-bold tabular-nums text-red-600 dark:text-red-400">{formatMoney(f.amount)}</span>
                </button>
                <button
                  type="button"
                  data-fav-edit={f.label}
                  onClick={() => edit(f)}
                  aria-label={`Cambiar el monto de ${f.label}`}
                  className="absolute top-1.5 right-1.5 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div ref={keypadRef} className="mt-7 scroll-mt-20">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
          {favorites.length ? "U otro monto" : "Monto"}
        </h2>
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm p-4">
          <p data-amount aria-live="polite" className={`text-center text-4xl font-bold tabular-nums ${amount ? "text-slate-900 dark:text-slate-50" : "text-slate-300 dark:text-slate-600"}`}>
            {shown}
          </p>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 200))}
            placeholder="Descripción (opcional), ej. Café"
            aria-label="Descripción (opcional)"
            className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-base text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                data-key={k}
                onClick={() => {
                  setAmount((a) => (fresh ? (k === "⌫" ? "" : pressKey("", k)) : pressKey(a, k)));
                  setFresh(false);
                }}
                aria-label={k === "⌫" ? "Borrar" : k === "." ? "Punto decimal" : k}
                className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-900 text-2xl font-semibold text-slate-800 dark:text-slate-100 active:bg-slate-200 dark:active:bg-slate-700"
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <h2 className="mt-5 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
          {preset ? "Toca la categoría para guardar" : "Y toca la categoría"}
        </h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              data-quick-cat={c.name}
              disabled={pending}
              onClick={() =>
                save({
                  amount,
                  description: description.trim(),
                  walletId: preset?.categoryId === c.id ? preset.walletId : null,
                  categoryId: c.id,
                  label: label(c.name),
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium disabled:opacity-60 ${
                preset?.categoryId === c.id
                  ? "border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-200"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              }`}
            >
              <CategoryIcon name={icon(c.icon)} className="w-4 h-4" />
              {c.name}
            </button>
          ))}
          {suggestions.map((s) => (
            <button
              key={s.name}
              type="button"
              data-quick-cat={s.name}
              disabled={pending}
              onClick={() =>
                save({ amount, description: description.trim(), walletId: null, newCategory: s, label: label(s.name) })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 px-3.5 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 disabled:opacity-60"
            >
              <CategoryIcon name={icon(s.icon)} className="w-4 h-4" />
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div
          data-toast
          role={toast.error ? "alert" : "status"}
          className={`fixed left-4 right-4 sm:left-auto sm:right-6 sm:w-96 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-6 z-50 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-xl text-sm font-medium ${
            toast.error ? "bg-red-600 text-white" : "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
          }`}
        >
          <span className="min-w-0">{toast.text}</span>
          {toast.undo && (
            <button type="button" data-undo onClick={undo} className="shrink-0 font-bold underline underline-offset-2">
              Deshacer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
