import { addPeriods } from "@/lib/utils/recurrence";
import type { getAllTransactions } from "./queries";
import { addMoney } from "@/lib/money";

type Transactions = Awaited<ReturnType<typeof getAllTransactions>>;
export type TransactionItem = Transactions[number];

export interface MonthOccurrence {
  date: Date;
  transaction: TransactionItem;
  /** true si es una repetición proyectada (no una fila real de la base) */
  projected: boolean;
}

/**
 * Una transacción recurrente cuya propia fecha de origen fue editada de
 * forma individual (ver editOccurrenceAmountAction) sigue existiendo como
 * "plantilla" para proyectar los meses siguientes, pero esa ocurrencia
 * puntual ya la representa una transacción real independiente — por eso no
 * debe listarse dos veces en el historial plano.
 *
 * Vive acá (y no en queries.ts) porque este archivo no importa nada del
 * lado servidor — así lo pueden usar tanto Server como Client Components
 * (ej. features/reports/aggregate.ts, usado desde ReportsView) sin arrastrar
 * el cliente de Prisma/pg al bundle del navegador.
 */
export function isHiddenRecurrenceTemplate<
  T extends { isRecurring: boolean; date: Date; excludedDates: Date[] },
>(t: T): boolean {
  if (!t.isRecurring) return false;
  const originTime = t.date.getTime();
  return t.excludedDates.some((d) => d.getTime() === originTime);
}

const MAX_ITERATIONS = 500;

function getRecurringOccurrencesInMonth(
  origin: Date,
  frequency: string,
  year: number,
  month: number
): Date[] {
  const monthStart = Date.UTC(year, month, 1);
  const monthEnd = Date.UTC(year, month + 1, 1); // exclusivo
  const occurrences: Date[] = [];

  // Cada repetición k se calcula desde el origen (ver addPeriods): no se "corre" el día.
  let k = 1;
  let cursor = addPeriods(origin, frequency, k);

  while (cursor.getTime() < monthEnd && k <= MAX_ITERATIONS) {
    if (cursor.getTime() >= monthStart) {
      occurrences.push(cursor);
    }
    k++;
    cursor = addPeriods(origin, frequency, k);
  }

  return occurrences;
}

/**
 * Devuelve todas las ocurrencias (reales + proyectadas) que caen dentro de
 * un mes dado. Una transacción recurrente que empezó en un mes anterior
 * aparece proyectada en los meses siguientes sin necesitar filas nuevas en
 * la base de datos.
 */
export function getMonthOccurrences(
  transactions: Transactions,
  year: number,
  month: number
): MonthOccurrence[] {
  const result: MonthOccurrence[] = [];

  for (const t of transactions) {
    const excluded = new Set(
      (t.excludedDates ?? []).map((d) => new Date(d).getTime())
    );

    const originDate = new Date(t.date);
    const originInMonth =
      originDate.getUTCFullYear() === year &&
      originDate.getUTCMonth() === month;

    if (originInMonth && !excluded.has(originDate.getTime())) {
      result.push({ date: originDate, transaction: t, projected: false });
    }

    if (t.isRecurring && t.recurrenceFrequency) {
      const occurrences = getRecurringOccurrencesInMonth(
        originDate,
        t.recurrenceFrequency,
        year,
        month
      );
      for (const occ of occurrences) {
        if (excluded.has(occ.getTime())) continue;
        result.push({ date: occ, transaction: t, projected: true });
      }
    }
  }

  return result;
}

/**
 * Total acumulado "hasta hoy" de un tipo (ingreso o gasto), incluyendo las
 * ocurrencias ya pasadas de las transacciones recurrentes — no solo su fila
 * de origen. Un sueldo mensual de $1000 que empezó hace 3 meses suma $3000
 * acá, aunque en la base solo exista una fila real.
 *
 * No proyecta hacia el futuro: se corta en el mes actual, igual que
 * cualquier "total ganado hasta la fecha" tendría sentido.
 */
export function getAllTimeTotal(
  transactions: Transactions,
  type: "INCOME" | "EXPENSE",
  today: Date = new Date()
): number {
  let total = 0;
  const recurring: TransactionItem[] = [];

  for (const t of transactions) {
    if (t.type !== type) continue;
    if (isHiddenRecurrenceTemplate(t)) continue;
    if (t.isRecurring && t.recurrenceFrequency) {
      recurring.push(t);
    } else {
      total = addMoney(total, t.amount);
    }
  }

  if (recurring.length === 0) return total;

  const nowYear = today.getUTCFullYear();
  const nowMonth = today.getUTCMonth();

  let year = nowYear;
  let month = nowMonth;
  for (const t of recurring) {
    const d = new Date(t.date);
    const dYear = d.getUTCFullYear();
    const dMonth = d.getUTCMonth();
    if (dYear < year || (dYear === year && dMonth < month)) {
      year = dYear;
      month = dMonth;
    }
  }

  while (year < nowYear || (year === nowYear && month <= nowMonth)) {
    for (const occ of getMonthOccurrences(recurring, year, month)) {
      total = addMoney(total, occ.transaction.amount);
    }
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }

  return total;
}
