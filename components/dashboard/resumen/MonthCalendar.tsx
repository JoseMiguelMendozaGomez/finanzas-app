"use client";

import {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  daysInMonth,
  firstWeekdayOfMonth,
} from "@/lib/utils/dates";
import type { DayParts } from "@/lib/utils/timezone";
import {
  getMonthOccurrences,
  type MonthOccurrence,
} from "@/features/transactions/recurrence";
import type { getAllTransactions } from "@/features/transactions/queries";
import DayOccurrenceRow from "./DayOccurrenceRow";
import { formatMoney, formatMoneyCompact } from "@/lib/format";
import { addMoney } from "@/lib/money";

type Transactions = Awaited<ReturnType<typeof getAllTransactions>>;

interface DayTotals {
  income: number;
  expense: number;
  items: MonthOccurrence[];
}

export interface CalendarReminder {
  id: string;
  title: string;
  dueDate: Date;
}

/** Intensidad del mapa de gasto: 4 niveles según el día de más gasto del mes. */
const HEAT = [
  "",
  "bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20",
  "bg-red-100 dark:bg-red-500/20 border-red-200 dark:border-red-500/30",
  "bg-red-200 dark:bg-red-500/35 border-red-300 dark:border-red-500/40",
  "bg-red-300 dark:bg-red-500/50 border-red-400 dark:border-red-500/60",
];

interface MonthCalendarProps {
  year: number;
  month: number; // 0-11
  transactions: Transactions;
  /** Pagos pendientes, para marcarlos en su día. */
  reminders?: CalendarReminder[];
  /** Colorea cada día según cuánto se gastó. */
  heat?: boolean;
  /** Hoy en la zona horaria de la persona. */
  today: DayParts;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export default function MonthCalendar({
  year,
  month,
  transactions,
  reminders = [],
  heat = false,
  today: todayParts,
  selectedDay,
  onSelectDay,
  onPrevMonth,
  onNextMonth,
}: MonthCalendarProps) {
  const totalDays = daysInMonth(year, month);
  const leadingBlanks = firstWeekdayOfMonth(year, month);

  const occurrences = getMonthOccurrences(transactions, year, month);

  const byDay = new Map<number, DayTotals>();
  for (const occ of occurrences) {
    const day = occ.date.getUTCDate();
    const entry = byDay.get(day) ?? { income: 0, expense: 0, items: [] };
    if (occ.transaction.type === "INCOME") entry.income = addMoney(entry.income, occ.transaction.amount);
    else entry.expense = addMoney(entry.expense, occ.transaction.amount);
    entry.items.push(occ);
    byDay.set(day, entry);
  }

  const maxExpense = Math.max(0, ...[...byDay.values()].map((d) => d.expense));
  const remindersByDay = new Map<number, CalendarReminder[]>();
  for (const r of reminders) {
    const d = new Date(r.dueDate);
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month) continue;
    remindersByDay.set(d.getUTCDate(), [...(remindersByDay.get(d.getUTCDate()) ?? []), r]);
  }

  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-4 sm:p-6">
      {/* Header: mes + navegación */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
          {MONTH_NAMES[month]} {year}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevMonth}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            aria-label="Mes anterior"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            aria-label="Mes siguiente"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Días de la semana */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-center text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide py-1"
          >
            {label}
          </div>
        ))}
      </div>

      {/* Grid de días */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {cells.map((day, i) => {
          if (day === null) {
            return <div key={`blank-${i}`} className="aspect-square" />;
          }
          const totals = byDay.get(day);
          const today = todayParts.year === year && todayParts.month === month && todayParts.day === day;
          const selected = selectedDay === day;
          const level = heat && totals?.expense && maxExpense > 0 ? Math.max(1, Math.ceil((totals.expense / maxExpense) * 4)) : 0;
          const dayReminders = remindersByDay.get(day);

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-current={today ? "date" : undefined}
              aria-label={`${day}${dayReminders ? `, ${dayReminders.length} pago pendiente` : ""}`}
              className={`relative aspect-square rounded-xl border p-1.5 sm:p-2 flex flex-col items-start justify-start text-left transition-colors ${
                selected
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50"
                  : level
                    ? `${HEAT[level]} ${today ? "ring-2 ring-blue-400" : ""}`
                  : today
                    ? "bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-600"
                    : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-800 hover:bg-slate-50"
              }`}
            >
              <span
                className={`text-xs sm:text-sm font-semibold ${
                  today ? "text-blue-700 dark:text-blue-400" : "text-slate-700 dark:text-slate-300"
                }`}
              >
                {day}
              </span>
              {dayReminders && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" title={dayReminders.map((r) => r.title).join(", ")} />
              )}
              <div className="mt-auto w-full space-y-0.5">
                {totals?.income ? (
                  <p className="text-[9px] sm:text-xs font-medium text-emerald-600 dark:text-emerald-400 truncate" title={`+${formatMoney(totals.income)}`}>
                    {/* Celular: corto (1.9K); pantallas más anchas: completo */}
                    <span className="sm:hidden">+<span className="money">{formatMoneyCompact(totals.income)}</span></span>
                    <span className="hidden sm:inline">+<span className="money">{formatMoney(totals.income)}</span></span>
                  </p>
                ) : null}
                {totals?.expense ? (
                  <p className="text-[9px] sm:text-xs font-medium text-red-600 dark:text-red-400 truncate" title={`-${formatMoney(totals.expense)}`}>
                    {/* Celular: corto (1.9K); pantallas más anchas: completo */}
                    <span className="sm:hidden">-<span className="money">{formatMoneyCompact(totals.expense)}</span></span>
                    <span className="hidden sm:inline">-<span className="money">{formatMoney(totals.expense)}</span></span>
                  </p>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Detalle del día seleccionado */}
      {selectedDay !== null && (
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
            {selectedDay} de {MONTH_NAMES[month]}
          </h3>
          {remindersByDay.get(selectedDay) && (
            <ul className="mb-3 space-y-1">
              {remindersByDay.get(selectedDay)!.map((r) => (
                <li key={r.id} className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-lg px-3 py-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                  Pago pendiente: {r.title}
                </li>
              ))}
            </ul>
          )}
          {byDay.get(selectedDay)?.items.length ? (
            <ul className="space-y-1">
              {byDay.get(selectedDay)!.items.map((occ) => (
                <DayOccurrenceRow
                  key={`${occ.transaction.id}-${occ.date.getTime()}`}
                  occurrence={occ}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400 dark:text-slate-500">
              Sin movimientos registrados este día.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
