// Datos del calendario de gastos. Sin nada del servidor.
import { getMonthOccurrences } from "@/features/transactions/recurrence";
import type { TransactionItem } from "@/features/transactions/recurrence";
import { addMonths, daysInMonth } from "@/lib/utils/dates";
import { addMoney } from "@/lib/money";

export const WEEKDAY_NAMES = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];

export interface CalendarInsights {
  /** Día del mes con más gasto. */
  topDay: { day: number; total: number } | null;
  /** Gasto promedio por día transcurrido del mes. */
  avgDaily: number;
  /** Día de la semana en que más se gasta (últimos 3 meses hasta hoy), si destaca. */
  topWeekday: { name: string; avg: number; overallAvg: number } | null;
}

/** Fin del día de hoy (calendario UTC, igual que las fechas guardadas). */
const endOfToday = (today: Date) => Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59);

export function computeCalendarInsights(
  transactions: TransactionItem[],
  year: number,
  month: number,
  today: Date = new Date()
): CalendarInsights {
  const limit = endOfToday(today);
  const byDay = new Map<number, number>();
  let total = 0;
  for (const occ of getMonthOccurrences(transactions, year, month)) {
    if (occ.transaction.type !== "EXPENSE" || occ.date.getTime() > limit) continue;
    const d = occ.date.getUTCDate();
    byDay.set(d, (byDay.get(d) ?? 0) + occ.transaction.amount);
    total = addMoney(total, occ.transaction.amount);
  }
  let topDay: CalendarInsights["topDay"] = null;
  for (const [day, t] of byDay) if (!topDay || t > topDay.total) topDay = { day, total: t };

  const isCurrent = year === today.getUTCFullYear() && month === today.getUTCMonth();
  const isFuture = year > today.getUTCFullYear() || (year === today.getUTCFullYear() && month > today.getUTCMonth());
  const elapsed = isFuture ? 0 : isCurrent ? today.getUTCDate() : daysInMonth(year, month);
  const avgDaily = elapsed > 0 ? total / elapsed : 0;

  // Por día de la semana: últimos 3 meses (incluido el actual) hasta hoy.
  const sums = Array(7).fill(0);
  const counts = Array(7).fill(0);
  const start = addMonths(today.getUTCFullYear(), today.getUTCMonth(), -2);
  const from = Date.UTC(start.year, start.month, 1);
  for (let d = from; d <= limit; d += 86_400_000) counts[new Date(d).getUTCDay()]++;
  for (let i = 0; i < 3; i++) {
    const { year: y, month: m } = addMonths(start.year, start.month, i);
    for (const occ of getMonthOccurrences(transactions, y, m)) {
      if (occ.transaction.type !== "EXPENSE" || occ.date.getTime() > limit) continue;
      sums[occ.date.getUTCDay()] = addMoney(sums[occ.date.getUTCDay()], occ.transaction.amount);
    }
  }
  const avgs = sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
  const overallAvg = sums.reduce((a, b) => a + b, 0) / Math.max(1, counts.reduce((a, b) => a + b, 0));
  const best = avgs.reduce((bi, v, i) => (v > avgs[bi] ? i : bi), 0);
  // Solo se menciona si destaca (al menos 30 % sobre el promedio).
  const topWeekday = overallAvg > 0 && avgs[best] >= overallAvg * 1.3 ? { name: WEEKDAY_NAMES[best], avg: avgs[best], overallAvg } : null;

  return { topDay, avgDaily, topWeekday };
}
