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

type Categories = Awaited<ReturnType<typeof getCategories>>;
type Transactions = Awaited<ReturnType<typeof getTransactionsByType>>;

interface TransactionViewProps {
  type: "INCOME" | "EXPENSE";
  categories: Categories["categories"];
  suggestions: Categories["suggestions"];
  transactions: Transactions;
  total: number;
  onBack: () => void;
}

const initialState: ActionState = {};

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
  });

  // Limpia el formulario tras una creación exitosa — no en cada envío, para
  // no perder lo ya tipeado si la Server Action devuelve un error.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (!state.errors && !state.message) {
      setValues({ amount: "", date: "", description: "" });
    }
  }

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
      setOfflineError("Completá el monto y la fecha.");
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
      isRecurring,
      recurrenceFrequency: isRecurring
        ? String(fd.get("recurrenceFrequency") ?? "")
        : undefined,
    });

    formEl.reset();
    setValues({ amount: "", date: "", description: "" });
    setSelection(null);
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

  const filteredPending = pending.filter((p) =>
    matchesQuery(p.categoryName, p.description)
  );
  const filteredTransactions = transactions.filter((t) =>
    matchesQuery(t.category.name, t.description)
  );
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
          eyebrow="Inverza"
          title={copy.title}
          description={`Total registrado: ${formatMoney(total)}`}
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
                  onClick={() =>
                    setSelection({ mode: "existing", categoryId: cat.id })
                  }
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
                  onClick={() =>
                    setSelection({
                      mode: "new",
                      name: sug.name,
                      icon: sug.icon,
                    })
                  }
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
          <Input
            id="date"
            name="date"
            label="Fecha"
            type="date"
            value={values.date}
            onChange={handleChange}
            error={state.errors?.date?.[0]}
          />
        </div>

        <Input
          id="description"
          name="description"
          label="Descripción (opcional)"
          placeholder={type === "INCOME" ? "Ej: Pago de quincena" : "Ej: Supermercado"}
          value={values.description}
          onChange={handleChange}
        />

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
            <div className="w-full sm:w-64">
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
          )}
        </div>

        {!hasAnyData ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{copy.emptyList}</p>
        ) : !hasFilteredResults ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No encontramos nada que coincida con &quot;{searchQuery}&quot;.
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
                      <span className="ml-2 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-1.5 py-0.5 rounded">
                        Pendiente de sincronizar
                      </span>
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
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-sm font-semibold ${copy.amountColor} opacity-70`}>
                    {copy.sign}{formatMoney(Number(p.amount.replace(",", ".")))}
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
            {filteredTransactions.map((t) =>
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
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-sm font-semibold ${copy.amountColor}`}>
                      {copy.sign}{formatMoney(t.amount)}
                    </span>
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
