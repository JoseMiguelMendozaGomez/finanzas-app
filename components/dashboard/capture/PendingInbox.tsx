"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/format";
import NavIcon from "@/components/dashboard/NavIcon";
import BottomSheet from "@/components/dashboard/capture/BottomSheet";
import {
  confirmManyPendingAction,
  confirmPendingAction,
  discardPendingAction,
  editAndConfirmPendingAction,
} from "@/features/capture/actions";
import type { PendingItem } from "@/features/capture/queries";

interface Props {
  initialItems: PendingItem[];
  categories: { id: string; name: string }[];
  /** Categorías sugeridas por la app que la persona aún no creó (se crean al confirmar). */
  suggestions: string[];
  wallets: { id: string; name: string }[];
}

/** Valor del selector: id de categoría, "new:Nombre" (sugerida) o "" (Otros). */
type CategoryChoice = string;

const SOURCE_LABEL: Record<string, string> = { applepay: "Apple Pay", email: "Correo" };
const field =
  "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none";

/** "" = Otros (se crea si no existe): así elegir "Otros" gana a la sugerencia del servidor. */
function choiceToInput(choice: CategoryChoice) {
  if (choice.startsWith("new:")) return { newCategoryName: choice.slice(4) };
  return choice ? { categoryId: choice } : { newCategoryName: OTHERS };
}

const OTHERS = "Otros";

/** "Hoy, 3:45 p. m." / "Ayer, 9:10 a. m." / "28 dic, 3:45 p. m." en la hora del teléfono. */
function whenLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString("es-PA", { hour: "numeric", minute: "2-digit" });
  const dayKey = (x: Date) => x.toLocaleDateString("en-CA");
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (dayKey(d) === dayKey(now)) return `Hoy, ${time}`;
  if (dayKey(d) === dayKey(yesterday)) return `Ayer, ${time}`;
  return `${d.toLocaleDateString("es-PA", { day: "numeric", month: "short" })}, ${time}`;
}

export default function PendingInbox({ initialItems, categories: allCategories, suggestions, wallets }: Props) {
  // "Otros" ya es la primera opción del selector; no se repite.
  const categories = useMemo(() => allCategories.filter((c) => c.name !== OTHERS), [allCategories]);
  const initialChoice = (i: PendingItem): CategoryChoice =>
    i.suggestedCategoryId && categories.some((c) => c.id === i.suggestedCategoryId) ? i.suggestedCategoryId : "";
  const [items, setItems] = useState(initialItems);
  // Lo que ya se confirmó o descartó aquí: una actualización atrasada del servidor (de una acción
  // anterior) no lo vuelve a mostrar.
  const resolved = useRef<Set<string>>(new Set());
  const [choices, setChoices] = useState<Record<string, CategoryChoice>>(() => Object.fromEntries(initialItems.map((i) => [i.id, initialChoice(i)])));
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pendingAll, startAll] = useTransition();
  // Las horas se muestran en el reloj del teléfono: solo después de montar (evita desajuste con el servidor).
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  // Si el servidor trae nuevos (otra pestaña, captura nueva), se suman sin perder lo elegido.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(initialItems.filter((i) => !resolved.current.has(i.id)));
    setChoices((prev) => {
      const next = { ...prev };
      for (const i of initialItems) {
        if (!(i.id in next)) next[i.id] = initialChoice(i);
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItems]);

  const total = useMemo(() => items.reduce((s, i) => s + i.amountCents, 0) / 100, [items]);

  function setBusyFor(id: string, on: boolean) {
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Quita la fila al instante; si el servidor falla, la devuelve a su lugar. */
  async function optimistic(item: PendingItem, run: () => Promise<{ ok: boolean; message?: string }>, okText: string) {
    const index = items.findIndex((i) => i.id === item.id);
    setNotice(null);
    setBusyFor(item.id, true);
    resolved.current.add(item.id);
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    let res: { ok: boolean; message?: string };
    try {
      res = await run();
    } catch {
      res = { ok: false, message: "Sin conexión. Intenta de nuevo." };
    }
    setBusyFor(item.id, false);
    if (res.ok) {
      setNotice({ ok: true, text: okText });
      return true;
    }
    resolved.current.delete(item.id);
    setItems((prev) => {
      if (prev.some((i) => i.id === item.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, item);
      return next;
    });
    setNotice({ ok: false, text: res.message || "No se pudo guardar. Intenta de nuevo." });
    return false;
  }

  function confirmOne(item: PendingItem) {
    void optimistic(item, () => confirmPendingAction({ id: item.id, ...choiceToInput(choices[item.id] ?? "") }), `Confirmado: ${item.merchant}.`);
  }

  function discardOne(item: PendingItem) {
    void optimistic(item, () => discardPendingAction(item.id), `Descartado: ${item.merchant}.`);
  }

  function confirmAll() {
    const snapshot = items;
    const payload = snapshot.map((i) => ({ id: i.id, ...choiceToInput(choices[i.id] ?? "") }));
    setSheetOpen(false);
    setNotice(null);
    for (const i of snapshot) resolved.current.add(i.id);
    setItems([]);
    startAll(async () => {
      let res: Awaited<ReturnType<typeof confirmManyPendingAction>>;
      try {
        res = await confirmManyPendingAction(payload);
      } catch {
        res = { ok: false, confirmed: [], failed: snapshot.map((i) => i.id), message: "Sin conexión. Intenta de nuevo." };
      }
      const done = new Set(res.confirmed);
      const back = snapshot.filter((i) => !done.has(i.id));
      for (const i of back) resolved.current.delete(i.id);
      if (back.length) setItems((prev) => [...back, ...prev.filter((p) => !back.some((b) => b.id === p.id))]);
      setNotice(
        back.length
          ? { ok: false, text: res.message || `Se confirmaron ${done.size}; ${back.length} no se pudieron guardar.` }
          : { ok: true, text: `Listo: ${done.size} ${done.size === 1 ? "gasto confirmado" : "gastos confirmados"}.` }
      );
    });
  }

  const categorySelect = (id: string, value: CategoryChoice, onChange: (v: string) => void, extra = "") => (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} ${extra}`}>
      <option value="">{OTHERS}</option>
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
      {suggestions.map((name) => (
        <option key={name} value={`new:${name}`}>
          {name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">Por confirmar</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Gastos que llegaron solos desde tu tarjeta. Revisa la categoría y confirma.
          </p>
        </div>
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            disabled={pendingAll}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            Confirmar todos ({items.length})
          </button>
        )}
      </div>

      {notice && (
        <p
          role={notice.ok ? "status" : "alert"}
          className={`text-sm rounded-xl px-4 py-3 ${notice.ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"}`}
        >
          {notice.text}
        </p>
      )}

      {items.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm px-6 py-12 text-center" data-pending-empty>
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">Todo al día</h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            Cuando pagues con Apple Pay o tu banco te avise de una compra, aparecerá aquí para que la confirmes con un toque.
          </p>
          <Link href="/conectar" className="inline-block mt-5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            Conectar Apple Pay o el correo del banco
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {items.length} {items.length === 1 ? "gasto" : "gastos"} · <span className="money">{formatMoney(total)}</span>
          </p>
          <ul className="space-y-3" data-pending-list>
            {items.map((item) => {
              const isBusy = busy.has(item.id);
              const isEditing = editing === item.id;
              return (
                <li
                  key={item.id}
                  data-pending-id={item.id}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-50 break-words">{item.merchant}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <time dateTime={item.occurredAt}>{mounted ? whenLabel(item.occurredAt) : ""}</time>
                        {item.cardLast4 && <span aria-label={`tarjeta terminada en ${item.cardLast4}`}>••{item.cardLast4}</span>}
                        {item.sources.map((s) => (
                          <span
                            key={s}
                            className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 text-[11px] font-medium"
                          >
                            {SOURCE_LABEL[s] ?? s}
                          </span>
                        ))}
                      </p>
                    </div>
                    <p className="money shrink-0 text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                      {formatMoney(item.amountCents / 100)}
                    </p>
                  </div>

                  {isEditing ? (
                    <EditForm
                      item={item}
                      choice={choices[item.id] ?? ""}
                      wallets={wallets}
                      categorySelect={categorySelect}
                      onCancel={() => setEditing(null)}
                      onSubmit={async (values) => {
                        setEditing(null);
                        return optimistic(item, () => editAndConfirmPendingAction({ id: item.id, ...values }), `Confirmado: ${values.merchant}.`);
                      }}
                    />
                  ) : (
                    <>
                      <div>
                        <label htmlFor={`cat-${item.id}`} className="sr-only">
                          Categoría
                        </label>
                        {categorySelect(`cat-${item.id}`, choices[item.id] ?? "", (v) => setChoices((p) => ({ ...p, [item.id]: v })))}
                      </div>
                      <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                        <button
                          type="button"
                          onClick={() => confirmOne(item)}
                          disabled={isBusy || pendingAll}
                          className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(item.id)}
                          disabled={isBusy || pendingAll}
                          className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => discardOne(item)}
                          disabled={isBusy || pendingAll}
                          className="py-2.5 px-3 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-60"
                        >
                          Descartar
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
            <NavIcon name="inbox" className="w-4 h-4" />
            ¿Quieres que lleguen más? <Link href="/conectar" className="underline">Conectar</Link>
          </p>
        </>
      )}

      <BottomSheet
        open={sheetOpen}
        title={`¿Confirmar ${items.length} gastos?`}
        onClose={() => setSheetOpen(false)}
      >
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Se guardarán como gastos con la categoría que tiene cada uno, por <span className="money font-semibold">{formatMoney(total)}</span> en total.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button type="button" onClick={confirmAll} className="py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
            Confirmar todos
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}

interface EditValues {
  amount: string;
  merchant: string;
  date: string;
  categoryId?: string;
  newCategoryName?: string;
  walletId?: string;
}

function EditForm({
  item,
  choice,
  wallets,
  categorySelect,
  onCancel,
  onSubmit,
}: {
  item: PendingItem;
  choice: CategoryChoice;
  wallets: { id: string; name: string }[];
  categorySelect: (id: string, value: CategoryChoice, onChange: (v: string) => void, extra?: string) => React.ReactNode;
  onCancel: () => void;
  onSubmit: (values: EditValues) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState((item.amountCents / 100).toFixed(2));
  const [merchant, setMerchant] = useState(item.merchant);
  const [date, setDate] = useState(() => new Date(item.occurredAt).toLocaleDateString("en-CA"));
  const [category, setCategory] = useState(choice);
  const [walletId, setWalletId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const base = `edit-${item.id}`;
  const label = "text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block";

  return (
    <form
      className="space-y-3 border-t border-slate-100 dark:border-slate-700 pt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const n = Number(amount.replace(",", "."));
        if (!Number.isFinite(n) || n <= 0 || n > 100000) return setError("Ingresa un monto entre 0.01 y 100000.");
        if (!merchant.trim()) return setError("Escribe el comercio.");
        setError(null);
        const cat = category || `new:${OTHERS}`;
        await onSubmit({
          amount,
          merchant: merchant.trim(),
          date,
          ...(cat.startsWith("new:") ? { newCategoryName: cat.slice(4) } : { categoryId: cat }),
          walletId: walletId || undefined,
        });
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${base}-amount`} className={label}>
            Monto
          </label>
          <input id={`${base}-amount`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor={`${base}-date`} className={label}>
            Fecha
          </label>
          <input id={`${base}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} required />
        </div>
      </div>
      <div>
        <label htmlFor={`${base}-merchant`} className={label}>
          Comercio
        </label>
        <input id={`${base}-merchant`} value={merchant} maxLength={120} onChange={(e) => setMerchant(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor={`${base}-cat`} className={label}>
          Categoría
        </label>
        {categorySelect(`${base}-cat`, category, setCategory)}
      </div>
      {wallets.length > 0 && (
        <div>
          <label htmlFor={`${base}-wallet`} className={label}>
            Cuenta o tarjeta
          </label>
          <select id={`${base}-wallet`} value={walletId} onChange={(e) => setWalletId(e.target.value)} className={field}>
            <option value="">{item.cardLast4 ? `Automática (la que termine en ${item.cardLast4})` : "Sin cuenta"}</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
        >
          Cancelar
        </button>
        <button type="submit" className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
          Guardar y confirmar
        </button>
      </div>
    </form>
  );
}
