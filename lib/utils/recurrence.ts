import { daysInMonth } from "./dates";

/**
 * Compartido entre Transacciones y Recordatorios — ambos módulos tienen el
 * mismo concepto de "esto se repite cada X" y no tiene sentido duplicar la
 * aritmética de fechas en cada feature.
 */
export const RECURRENCE_FREQUENCIES = [
  "WEEKLY",
  "BIWEEKLY",
  "MONTHLY",
  "ANNUAL",
] as const;

export type RecurrenceFrequencyValue = (typeof RECURRENCE_FREQUENCIES)[number];

export const FREQUENCY_LABELS: Record<string, string> = {
  WEEKLY: "Semanal",
  BIWEEKLY: "Quincenal",
  MONTHLY: "Mensual",
  ANNUAL: "Anual",
};

export const NOTIFY_OFFSETS = ["DAY_BEFORE", "SAME_DAY_MORNING"] as const;

export type NotifyOffsetValue = (typeof NOTIFY_OFFSETS)[number];

export const NOTIFY_OFFSET_LABELS: Record<string, string> = {
  DAY_BEFORE: "Un día antes",
  SAME_DAY_MORNING: "El mismo día en la mañana",
};

/**
 * La repetición número `n` contando desde `origin` (n = 1 es la siguiente).
 * Se calcula siempre desde la fecha original, no desde la repetición anterior: así un
 * pago del 31 cae el 28 de febrero y vuelve al 31 en marzo (antes se quedaba en el 28),
 * y uno anual del 29 de febrero vuelve al 29 en los años bisiestos.
 */
export function addPeriods(origin: Date, frequency: string, n: number): Date {
  const d = new Date(origin);
  switch (frequency) {
    case "WEEKLY":
      d.setUTCDate(d.getUTCDate() + 7 * n);
      return d;
    case "BIWEEKLY":
      d.setUTCDate(d.getUTCDate() + 14 * n);
      return d;
    case "MONTHLY":
    case "ANNUAL": {
      const months = frequency === "MONTHLY" ? n : 12 * n;
      const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
      const year = Math.floor(total / 12);
      const month = total % 12;
      const day = Math.min(origin.getUTCDate(), daysInMonth(year, month));
      d.setUTCFullYear(year, month, day);
      return d;
    }
    default:
      return d;
  }
}

/** La siguiente repetición (recordatorios: de un vencimiento al próximo). */
export function addPeriod(date: Date, frequency: string): Date {
  return addPeriods(date, frequency, 1);
}
