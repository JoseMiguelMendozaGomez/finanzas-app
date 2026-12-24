"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui";
import BalanceSummary from "@/components/dashboard/resumen/BalanceSummary";
import MonthCalendar, { type CalendarReminder } from "@/components/dashboard/resumen/MonthCalendar";
import { computeCalendarInsights } from "@/features/reports/calendar-insights";
import { dateFromParts, type DayParts } from "@/lib/utils/timezone";
import { formatMoney } from "@/lib/format";
import { MONTH_NAMES, addMonths } from "@/lib/utils/dates";
import { getMonthOccurrences } from "@/features/transactions/recurrence";
import type { getAllTransactions } from "@/features/transactions/queries";
import { addMoney } from "@/lib/money";

interface ResumenViewProps {
  transactions: Awaited<ReturnType<typeof getAllTransactions>>;
  reminders: CalendarReminder[];
  /** Hoy en la zona horaria de la persona (lo calcula el servidor). */
  today: DayParts;
}

export default function ResumenView({ transactions, reminders, today }: ResumenViewProps) {
  const [heat, setHeat] = useState(false);
  const [{ year, month }, setCursor] = useState({
    year: today.year,
    month: today.month,
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const { income, expense } = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const occ of getMonthOccurrences(transactions, year, month)) {
      if (occ.transaction.type === "INCOME") income = addMoney(income, occ.transaction.amount);
      else expense = addMoney(expense, occ.transaction.amount);
    }
    return { income, expense };
  }, [transactions, year, month]);

  const insights = useMemo(() => computeCalendarInsights(transactions, year, month, dateFromParts(today)), [transactions, year, month, today]);

  function goToMonth(delta: number) {
    setCursor((c) => addMonths(c.year, c.month, delta));
    setSelectedDay(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumen"
        description="Vista de calendario de todos tus ingresos y gastos."
      />

      <BalanceSummary
        income={income}
        expense={expense}
        monthLabel={`${MONTH_NAMES[month]} ${year}`}
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1" role="group" aria-label="Vista del calendario">
          {[
            { v: false, label: "Calendario" },
            { v: true, label: "Mapa de gasto" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => setHeat(o.v)}
              aria-pressed={heat === o.v}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                heat === o.v ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-sm" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {heat && (
          <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            Menos
            <span className="w-3 h-3 rounded bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20" />
            <span className="w-3 h-3 rounded bg-red-100 dark:bg-red-500/20" />
            <span className="w-3 h-3 rounded bg-red-200 dark:bg-red-500/35" />
            <span className="w-3 h-3 rounded bg-red-300 dark:bg-red-500/50" />
            Más
          </span>
        )}
      </div>

      <MonthCalendar
        year={year}
        month={month}
        transactions={transactions}
        reminders={reminders}
        today={today}
        heat={heat}
        selectedDay={selectedDay}
        onSelectDay={(day) =>
          setSelectedDay((prev) => (prev === day ? null : day))
        }
        onPrevMonth={() => goToMonth(-1)}
        onNextMonth={() => goToMonth(1)}
      />

      {(insights.topDay || insights.topWeekday) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {insights.topDay && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Día de más gasto</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {insights.topDay.day} de {MONTH_NAMES[month].toLowerCase()}
              </p>
              <p className="money text-sm text-red-600 dark:text-red-400">{formatMoney(insights.topDay.total)}</p>
            </div>
          )}
          {insights.avgDaily > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Promedio por día</p>
              <p className="money text-lg font-bold text-slate-900 dark:text-slate-50">{formatMoney(insights.avgDaily)}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">en gastos este mes</p>
            </div>
          )}
          {insights.topWeekday && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Tu día caro</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-50 first-letter:uppercase">Los {insights.topWeekday.name}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                gastas <span className="money">{formatMoney(insights.topWeekday.avg)}</span> en promedio (normal:{" "}
                <span className="money">{formatMoney(insights.topWeekday.overallAvg)}</span>)
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
