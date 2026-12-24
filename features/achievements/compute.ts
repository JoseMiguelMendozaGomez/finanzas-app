// Racha y logros: se calculan con los datos que ya existen (sin tablas nuevas).
// Sin nada del servidor, para poder probarlo y usarlo en cualquier lado.
import { getMonthOccurrences, isHiddenRecurrenceTemplate } from "@/features/transactions/recurrence";
import type { TransactionItem } from "@/features/transactions/recurrence";
import { computeCategoryBreakdown } from "@/features/reports/aggregate";
import { addMonths } from "@/lib/utils/dates";
import { addMoney, sumMoney } from "@/lib/money";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  /** Pista de cuánto falta, si no se ha ganado. */
  progress?: string;
}

export interface AchievementsData {
  streak: number;
  bestStreak: number;
  achievements: Achievement[];
}

const DAY = 86_400_000;

/** "Hoy" como medianoche UTC. `now` viene en la zona de la persona (ver lib/utils/timezone). */
function todayKey(now: Date) {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/** Días seguidos con al menos un movimiento, terminando hoy (o ayer, si hoy aún no anotas nada). */
export function computeStreaks(transactions: TransactionItem[], now: Date = new Date()) {
  const days = new Set<number>();
  for (const t of transactions) {
    if (isHiddenRecurrenceTemplate(t)) continue;
    const d = new Date(t.date);
    days.add(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  const today = todayKey(now);
  let cursor = days.has(today) ? today : today - DAY;
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor -= DAY;
  }
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of [...days].sort((a, b) => a - b)) {
    run = prev !== null && day - prev === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { streak, bestStreak: Math.max(best, streak) };
}

export function computeAchievements(input: {
  transactions: TransactionItem[];
  goals: { targetAmount: number; currentAmount: number }[];
  monthlyBudget: number | null;
  categoryBudgets: { categoryId: string; amount: number }[];
  walletCount: number;
  now?: Date;
}): AchievementsData {
  const now = input.now ?? new Date();
  const { streak, bestStreak } = computeStreaks(input.transactions, now);
  const real = input.transactions.filter((t) => !isHiddenRecurrenceTemplate(t));
  const count = real.length;

  // Mes pasado completo: ¿dentro del presupuesto? ¿en verde?
  const prev = addMonths(now.getUTCFullYear(), now.getUTCMonth(), -1);
  const prevBreakdown = computeCategoryBreakdown(input.transactions, "EXPENSE", prev.year, prev.month);
  const prevSpent = sumMoney(prevBreakdown.map((c) => c.total));
  const prevByCat = new Map(prevBreakdown.map((c) => [c.categoryId, c.total]));
  const hasBudgets = Boolean(input.monthlyBudget) || input.categoryBudgets.length > 0;
  const underBudget =
    hasBudgets &&
    prevSpent > 0 &&
    (!input.monthlyBudget || prevSpent <= input.monthlyBudget) &&
    input.categoryBudgets.every((b) => (prevByCat.get(b.categoryId) ?? 0) <= b.amount);

  // Algún mes ya cerrado con más ingresos que gastos (últimos 12).
  let greenMonth = false;
  for (let i = 1; i <= 12 && !greenMonth; i++) {
    const { year, month } = addMonths(now.getUTCFullYear(), now.getUTCMonth(), -i);
    let inc = 0;
    let exp = 0;
    for (const occ of getMonthOccurrences(input.transactions, year, month)) {
      if (occ.transaction.type === "INCOME") inc = addMoney(inc, occ.transaction.amount);
      else exp = addMoney(exp, occ.transaction.amount);
    }
    greenMonth = inc > 0 && inc > exp;
  }

  const goalDone = input.goals.some((g) => g.targetAmount > 0 && g.currentAmount >= g.targetAmount);
  const left = (target: number, have: number, unit: string) => `Te faltan ${target - have} ${unit}`;

  return {
    streak,
    bestStreak,
    achievements: [
      { id: "first", title: "Primer paso", description: "Registraste tu primer movimiento.", earned: count > 0, progress: "Anota tu primer ingreso o gasto" },
      { id: "streak7", title: "Una semana seguida", description: "7 días seguidos anotando movimientos.", earned: bestStreak >= 7, progress: left(7, Math.min(streak, 7), "días seguidos") },
      { id: "streak30", title: "Un mes seguido", description: "30 días seguidos anotando movimientos.", earned: bestStreak >= 30, progress: left(30, Math.min(streak, 30), "días seguidos") },
      { id: "tx100", title: "100 movimientos", description: "Llevas 100 movimientos registrados.", earned: count >= 100, progress: left(100, Math.min(count, 100), "movimientos") },
      { id: "budget", title: "Mes bajo presupuesto", description: "El mes pasado no te pasaste de tus presupuestos.", earned: underBudget, progress: hasBudgets ? "Cierra un mes sin pasarte" : "Pon un presupuesto en Categorías" },
      { id: "green", title: "Mes en verde", description: "Cerraste un mes ganando más de lo que gastaste.", earned: greenMonth, progress: "Termina un mes con balance positivo" },
      { id: "goal", title: "Meta cumplida", description: "Llegaste al 100 % de una meta de ahorro.", earned: goalDone, progress: input.goals.length ? "Completa una de tus metas" : "Crea una meta de ahorro" },
      { id: "wallets", title: "Todo en su lugar", description: "Registraste tus cuentas o tarjetas.", earned: input.walletCount > 0, progress: "Agrega una cuenta en Cuentas" },
    ],
  };
}
