"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { PageHeader, Input, CategoryIcon, ConfirmDialog } from "@/components/ui";
import {
  createTransactionAction,
  deleteTransactionAction,
  type ActionState,
} from "@/features/transactions/actions";
import {
  DEFAULT_CATEGORY_ICON,
  CATEGORY_ICON_NAMES,
  type CategoryIconName,
} from "@/features/transactions/default-categories";
import type {
  getCategories,
  getTransactionsByType,
} from "@/features/transactions/queries";
import EditTransactionRow from "./EditTransactionRow";
import {
  queueTransaction,
  getQueuedTransactions,
  removeQueuedTransaction,
  type QueuedTransaction,
} from "@/lib/offline/db";
import { QUEUE_CHANGED_EVENT } from "@/lib/offline/events";
import { useOnlineStatus } from "@/lib/offline/useOnlineStatus";
import { FREQUENCY_LABELS, NOTIFY_OFFSET_LABELS } from "@/lib/utils/recurrence";
import { useFormFields } from "@/lib/hooks/useFormFields";
import { formatMoney } from "@/lib/format";
import { localDateInput } from "@/lib/utils/dates";
import { matchRule, type RuleLite } from "@/features/rules/match";
import type { WalletLite } from "@/features/wallets/balances";
import WalletPicker from "./WalletPicker";
import ReceiptInput from "./ReceiptInput";
import DateQuickPicks from "./DateQuickPicks";
import HistoryFilters, { EMPTY_FILTERS, countActiveFilters, matchesFilters } from "./HistoryFilters";

type Categories = Awaited<ReturnType<typeof getCategories>>;
type Transactions = Awaited<ReturnType<typeof getTransactionsByType>>;

interface TransactionViewProps {
  type: "INCOME" | "EXPENSE";
  categories: Categories["categories"];
  suggestions: Categories["suggestions"];
  transactions: Transactions;
  total: number;
  wallets: WalletLite[];
  rules: RuleLite[];
  onBack: () => void;
}

const initialState: ActionState = {};

const HISTORY_PAGE = 100;

type Selection =
  | { mode: "existing"; categoryId: string }
  | { mode: "new"; name: string; icon: CategoryIconName };

const COPY = {
  INCOME: {
    title: "Ingresos",
    submitLabel: "Registrar ingreso",
    submitPending: "Guardando...",
    emptyList: "Todavía no has registrado ningún ingreso.",
    amountColor: "text-emerald-600 dark:text-emerald-400",
    iconBg: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    sign: "+",
  },
  EXPENSE: {
    title: "Gastos",
    submitLabel: "Registrar gasto",
    submitPending: "Guardando...",
    emptyList: "Todavía no has registrado ningún gasto.",
    amountColor: "text-red-600 dark:text-red-400",
    iconBg: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400",
    sign: "-",
  },
} as const;

export default function TransactionView({
  type,
  categories,
  suggestions,
  transactions,
  total,
  wallets,
  rules,
  onBack,
}: TransactionViewProps) {
  const copy = COPY[type];
  const boundCreateAction = createTransactionAction.bind(null, type);
  const [state, formAction, isPending] = useActionState(
    boundCreateAction,
    initialState
  );
  const [selection, setSelection] = useState<Selection | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customIcon, setCustomIcon] = useState<CategoryIconName>(
    DEFAULT_CATEGORY_ICON
  );
  const [isRecurring, setIsRecurring] = useState(false);
  const [notifyReminder, setNotifyReminder] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const isOnline = useOnlineStatus();
  const [pending, setPending] = useState<QueuedTransaction[]>([]);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [values, handleChange, setValues] = useFormFields({
    amount: "",
    date: "",
    description: "",
    notes: "",
  });
  const [walletId, setWalletIdState] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  // Si la persona eligió la categoría a mano, las reglas automáticas no la cambian.
  const [manualCategory, setManualCategory] = useState(false);
  const [ruleHint, setRuleHint] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // Con miles de movimientos, pintar todos a la vez traba el celular.
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE);
  const [savedCount, setSavedCount] = useState(0);
  const walletKey = `inverza-wallet-${type}`;

  // Limpia el formulario tras una creación exitosa — no en cada envío, para
  // no perder lo ya tipeado si la Server Action devuelve un error.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (!state.errors && !state.message) {
      setValues({ amount: "", date: localDateInput(), description: "", notes: "" });
      setShowNotes(false);
      setManualCategory(false);
      setRuleHint(null);
      setSavedCount((n) => n + 1);
    }
  }

  // Fecha de hoy y última cuenta usada: se leen en el navegador (el servidor
  // no sabe la hora local ni lo guardado en este dispositivo).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues((v) => (v.date ? v : { ...v, date: localDateInput() }));
    const saved = localStorage.getItem(walletKey);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved && wallets.some((w) => w.id === saved)) setWalletIdState(saved);
  }, [setValues, walletKey, wallets]);

  function setWalletId(id: string) {
    setWalletIdState(id);
    localStorage.setItem(walletKey, id);
  }

  function pickCategory(next: Selection) {
    setSelection(next);
    setManualCategory(true);
    setRuleHint(null);
  }

  function handleDescriptionChange(e: React.ChangeEvent<HTMLInputElement>) {
    handleChange(e);
    if (manualCategory) return;
    const rule = matchRule(e.target.value, rules);
    const category = rule && categories.find((c) => c.id === rule.categoryId);
    if (category) {
      setSelection({ mode: "existing", categoryId: category.id });
      setRuleHint(`Elegimos "${category.name}" por tu regla "${rule.keyword}".`);
    } else if (ruleHint) {
      setSelection(null);
      setRuleHint(null);
    }
  }

  /** Copia un movimiento al formulario con la fecha de hoy, para guardarlo otra vez. */
  function duplicate(t: Transactions[number]) {
    setSelection({ mode: "existing", categoryId: t.categoryId });
    setManualCategory(true);
    setRuleHint(null);
    setValues({ amount: t.amount.toFixed(2), date: localDateInput(), description: t.description ?? "", notes: t.notes ?? "" });
    setShowNotes(Boolean(t.notes));
    if (!t.walletId || wallets.some((w) => w.id === t.walletId)) setWalletIdState(t.walletId ?? "");
    setIsRecurring(false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("amount")?.focus({ preventScroll: true }), 300);
  }

  const walletName = (id: string | null | undefined) => (id ? wallets.find((w) => w.id === id)?.name ?? null : null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const all = await getQueuedTransactions();
      if (!cancelled) setPending(all.filter((p) => p.type === type));
    }
    load();
    window.addEventListener(QUEUE_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(QUEUE_CHANGED_EVENT, load);
    };
  }, [type]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (isOnline) return; // el <form action> normal se encarga

    e.preventDefault();
    setOfflineError(null);

    if (!selection || selection.mode !== "existing") {
      setOfflineError(
        "Sin conexión no se pueden crear categorías nuevas — elige una que ya exista."
      );
      return;
    }

    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    const amount = String(fd.get("amount") ?? "").trim();
    const date = String(fd.get("date") ?? "").trim();
    if (!amount || !date) {
      setOfflineError("Completa el monto y la fecha.");
      return;
    }
    const amountNumber = Number(amount.replace(",", "."));
    if (!/^[0-9]+([.,][0-9]{1,2})?$/.test(amount) || !(amountNumber > 0) || amountNumber > 9_999_999_999) {
      setOfflineError("Escribe un monto mayor a 0, con hasta 2 decimales.");
      return;
    }

    const category = categories.find((c) => c.id === selection.categoryId);

    await queueTransaction({
      type,
      amount,
      date,
      description: String(fd.get("description") ?? ""),
      categoryId: selection.categoryId,
      categoryName: category?.name ?? "Categoría",
      categoryIcon: category?.icon ?? null,
      walletId: walletId || undefined,
      notes: String(fd.get("notes") ?? ""),
      isRecurring,
      recurrenceFrequency: isRecurring
        ? String(fd.get("recurrenceFrequency") ?? "")
        : undefined,
    });

    formEl.reset();
    setValues({ amount: "", date: localDateInput(), description: "", notes: "" });
    setShowNotes(false);
    setSelection(null);
    setManualCategory(false);
    setIsRecurring(false);
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteId) return;
    setDeletePending(true);
    await deleteTransactionAction(confirmDeleteId);
    setDeletePending(false);
    setConfirmDeleteId(null);
  }

  const query = searchQuery.trim().toLowerCase();
  const matchesQuery = (categoryName: string, description: string | null) =>
    !query ||
    categoryName.toLowerCase().includes(query) ||
    (description ?? "").toLowerCase().includes(query);

  const filteredPending = pending.filter(
    (p) =>
      matchesQuery(p.categoryName, p.description) &&
      matchesFilters({ ...p, amount: Number(p.amount.replace(",", ".")) }, filters)
  );
  const filteredTransactions = transactions.filter(
    (t) => matchesQuery(t.category.name, `${t.description ?? ""} ${t.notes ?? ""}`) && matchesFilters(t, filters)
  );
  const visibleTransactions = filteredTransactions.slice(0, visibleCount);
  const hiddenCount = filteredTransactions.length - visibleTransactions.length;
  const activeFilters = countActiveFilters(filters);
  const hasAnyData = pending.length > 0 || transactions.length > 0;
  const hasFilteredResults =
    filteredPending.length > 0 || filteredTransactions.length > 0;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
          aria-label="Volver al resumen"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <PageHeader
          title={copy.title}
          description={<>Total registrado: <span className="money">{formatMoney(total)}</span></>}
        />
      </div>

      {/* Formulario */}
      <form
        ref={formRef}
        action={formAction}
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6"
      >
        {!isOnline && (
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 rounded-lg px-3 py-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            Sin conexión: esto se guarda en el celular y se sube solo cuando
            vuelva la señal. No se pueden crear categorías nuevas offline.
          </div>
        )}
        <input
          type="hidden"
          name="categoryId"
          value={selection?.mode === "existing" ? selection.categoryId : ""}
          readOnly
        />
        <input
          type="hidden"
          name="newCategoryName"
          value={selection?.mode === "new" ? selection.name : ""}
          readOnly
        />
        <input
          type="hidden"
          name="newCategoryIcon"
          value={selection?.mode === "new" ? selection.icon : ""}
          readOnly
        />

        {/* Selector de categoría */}
        <div>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
            Categoría
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active =
                selection?.mode === "existing" &&
                selection.categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => pickCategory({ mode: "existing", categoryId: cat.id })}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                    active
                      ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                      : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  <CategoryIcon
                    name={(cat.icon as CategoryIconName) ?? "other"}
                    className="w-4 h-4"
                  />
                  {cat.name}
                </button>
              );
            })}

            {suggestions.map((sug) => {
              const active =
                selection?.mode === "new" && selection.name === sug.name;
              return (
                <button
                  key={sug.name}
                  type="button"
                  onClick={() => pickCategory({ mode: "new", name: sug.name, icon: sug.icon })}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed text-sm font-medium transition-colors ${
                    active
                      ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                      : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  <CategoryIcon name={sug.icon} className="w-4 h-4" />
                  {sug.name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCustomOpen((v) => !v)}
              disabled={!isOnline}
              title={!isOnline ? "Necesitas conexión para crear categorías" : undefined}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                customOpen
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                  : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
              }`}
            >
              + Otra categoría
            </button>
          </div>

          {customOpen && (
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <p
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg w-fit ${
                  type === "INCOME"
                    ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400"
                }`}
              >
                Se creará como categoría de {type === "INCOME" ? "ingreso" : "gasto"}
              </p>
              <Input
                id="custom-category-name"
                label="Nombre de la categoría"
                placeholder='Ej: "Dinero prestado"'
                value={customName}
                onChange={(e) => {
                  setCustomName(e.target.value);
                  setSelection({
                    mode: "new",
                    name: e.target.value,
                    icon: customIcon,
                  });
                }}
              />
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 block">
                  Ícono (opcional — si no eliges uno se usa el ícono por
                  defecto)
                </span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_ICON_NAMES.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => {
                        setCustomIcon(icon);
                        if (customName) {
                          setSelection({
                            mode: "new",
                            name: customName,
                            icon,
                          });
                        }
                      }}
                      className={`w-9 h-9 flex items-center justify-center rounded-lg border transition-colors ${
                        customIcon === icon
                          ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100"
                      }`}
                      aria-label={icon}
                    >
                      <CategoryIcon name={icon} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {ruleHint && (
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1.5">{ruleHint}</p>
          )}
          {state.errors?.categoryId && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">
              {state.errors.categoryId[0]}
            </p>
          )}
          {offlineError && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1.5" role="alert">
              {offlineError}
            </p>
          )}
        </div>

        <WalletPicker wallets={wallets} value={walletId} onChange={setWalletId} />

        {/* Monto + fecha */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            id="amount"
            name="amount"
            label="Monto"
            type="text"
            inputMode="decimal"
            pattern="^[0-9]+([.,][0-9]{1,2})?$"
            placeholder="0.00"
            value={values.amount}
            onChange={handleChange}
            error={state.errors?.amount?.[0]}
          />
          <div>
            <Input
              id="date"
              name="date"
              label="Fecha"
              type="date"
              value={values.date}
              onChange={handleChange}
              error={state.errors?.date?.[0]}
            />
            <DateQuickPicks value={values.date} onPick={(date) => setValues((v) => ({ ...v, date }))} />
          </div>
        </div>

        <Input
          id="description"
          name="description"
          label="Descripción (opcional)"
          placeholder={type === "INCOME" ? "Ej: Pago de quincena" : "Ej: Supermercado"}
          value={values.description}
          onChange={handleDescriptionChange}
        />

        {/* Nota */}
        {showNotes ? (
          <div>
            <label htmlFor="notes" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
              Nota
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={2}
              maxLength={500}
              value={values.notes}
              onChange={handleChange}
              placeholder='Ej: "Cena con Ana", "Factura #123"'
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
            />
            <p className={`text-xs mt-1 text-right ${values.notes.length >= 500 ? "text-red-600 dark:text-red-400 font-medium" : "text-slate-400 dark:text-slate-500"}`} aria-live="polite">
              {values.notes.length}/500{values.notes.length >= 500 ? " — llegaste al máximo" : ""}
            </p>
            {state.errors?.notes && <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">{state.errors.notes[0]}</p>}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline -mt-2"
          >
            + Agregar nota
          </button>
        )}

        {isOnline && <ReceiptInput id={`receipt-${type}`} resetKey={savedCount} />}

        {/* Recurrencia */}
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
              Este {type === "INCOME" ? "ingreso" : "gasto"} se repite
            </span>
          </label>

          {isRecurring && (
            <div className="max-w-xs">
              <label
                htmlFor="recurrenceFrequency"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 block"
              >
                Frecuencia
              </label>
              <select
                id="recurrenceFrequency"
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

        {/* Recordatorio por correo — solo para gastos */}
        {type === "EXPENSE" && (
          <div className="space-y-3">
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
              <div className="max-w-xs">
                <label
                  htmlFor="notifyOffset"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 block"
                >
                  ¿Cuándo avisarte?
                </label>
                <select
                  id="notifyOffset"
                  name="notifyOffset"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  defaultValue="SAME_DAY_MORNING"
                >
                  {Object.entries(NOTIFY_OFFSET_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                {state.errors?.notifyOffset && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                    {state.errors.notifyOffset[0]}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {state.message && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {state.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold rounded-xl transition-all duration-200 shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isPending
            ? copy.submitPending
            : isOnline
              ? copy.submitLabel
              : "Guardar sin conexión"}
        </button>
      </form>

      {/* Lista */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
            Historial de {type === "INCOME" ? "ingresos" : "gastos"}
          </h2>
          {hasAnyData && (
            <div className="w-full sm:w-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className={`shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-sm font-medium border transition-colors ${
                filtersOpen || activeFilters
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 4.5h18M6.75 12h10.5M10.5 19.5h3" />
              </svg>
              Filtros{activeFilters ? ` (${activeFilters})` : ""}
            </button>
            <div className="flex-1 sm:w-64">
              <Input
                id={`search-${type}`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por categoría o descripción"
                aria-label="Buscar en el historial"
                size="sm"
                iconLeft={
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 21l-4.35-4.35M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0z" />
                  </svg>
                }
              />
            </div>
            </div>
          )}
        </div>

        {filtersOpen && hasAnyData && (
          <HistoryFilters value={filters} onChange={setFilters} categories={categories} wallets={wallets} />
        )}

        {!hasAnyData ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{copy.emptyList}</p>
        ) : !hasFilteredResults ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {searchQuery ? <>No encontramos nada que coincida con &quot;{searchQuery}&quot;.</> : "No hay movimientos con estos filtros."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredPending.map((p) => (
              <li
                key={p.localId}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${copy.iconBg} opacity-70`}
                  >
                    <CategoryIcon
                      name={(p.categoryIcon as CategoryIconName) ?? "other"}
                      className="w-4 h-4"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                      {p.categoryName}
                      {p.error ? (
                        <span className="ml-2 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 rounded">
                          No se guardó
                        </span>
                      ) : (
                        <span className="ml-2 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 rounded">
                          Pendiente de sincronizar
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {new Date(p.date).toLocaleDateString("es-PA", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                      {p.description ? ` · ${p.description}` : ""}
                    </p>
                    {p.error && (
                      <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                        {p.error.replace(/[.\s]*$/, ".")} Anótalo de nuevo y quita este con la ✕.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-sm font-semibold ${copy.amountColor} opacity-70`}>
                    {copy.sign}<span className="money">{formatMoney(Number(p.amount.replace(",", ".")))}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeQueuedTransaction(p.localId)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors"
                    aria-label="Cancelar (no sincronizar)"
                    title="Cancelar — no se va a subir"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </li>
            ))}
            {visibleTransactions.map((t) =>
              editingId === t.id ? (
                <li key={t.id} className="py-3">
                  <EditTransactionRow
                    id={t.id}
                    type={type}
                    amount={t.amount}
                    date={t.date}
                    description={t.description}
                    categoryId={t.categoryId}
                    isRecurring={t.isRecurring}
                    recurrenceFrequency={t.recurrenceFrequency}
                    notifyOffset={t.notifyOffset}
                    notes={t.notes}
                    walletId={t.walletId}
                    wallets={wallets}
                    receiptVersion={t.receiptVersion}
                    updatedAt={t.updatedAt}
                    categories={categories}
                    onDone={() => setEditingId(null)}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              ) : (
                <li
                  key={t.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${copy.iconBg}`}
                    >
                      <CategoryIcon
                        name={(t.category.icon as CategoryIconName) ?? "other"}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                        {t.category.name}
                        {t.isRecurring && (
                          <span className="ml-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 px-1.5 py-0.5 rounded">
                            {t.recurrenceFrequency
                              ? FREQUENCY_LABELS[t.recurrenceFrequency]
                              : "Recurrente"}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {new Date(t.date).toLocaleDateString("es-PA", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                        {t.description ? ` · ${t.description}` : ""}
                        {walletName(t.walletId) ? ` · ${walletName(t.walletId)}` : ""}
                      </p>
                      {t.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 italic mt-0.5 line-clamp-2">{t.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`money text-sm font-semibold ${copy.amountColor}`}>
                      {copy.sign}{formatMoney(t.amount)}
                    </span>
                    {t.receiptVersion && (
                      <a
                        href={`/api/receipt/${t.id}?v=${t.receiptVersion}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                        aria-label="Ver foto del recibo"
                        title="Ver recibo"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                        </svg>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => duplicate(t)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                      aria-label="Duplicar"
                      title="Duplicar con fecha de hoy"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(t.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                      aria-label="Editar"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(t.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors"
                      aria-label="Eliminar"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
        {hasFilteredResults && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + HISTORY_PAGE)}
            className="mt-3 w-full py-2.5 text-sm font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Ver más ({hiddenCount} {hiddenCount === 1 ? "restante" : "restantes"})
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title={`¿Eliminar este ${type === "INCOME" ? "ingreso" : "gasto"}?`}
        description={(() => {
          const t = transactions.find((tx) => tx.id === confirmDeleteId);
          return t
            ? `Se eliminará "${t.category.name}" por ${formatMoney(t.amount)}. Esta acción no se puede deshacer.`
            : "Esta acción no se puede deshacer.";
        })()}
        confirmLabel="Eliminar"
        pending={deletePending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
