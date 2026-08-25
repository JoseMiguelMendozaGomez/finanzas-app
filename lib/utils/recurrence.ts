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

export function addPeriod(date: Date, frequency: string): Date {
  const d = new Date(date);
  switch (frequency) {
    case "WEEKLY":
      d.setUTCDate(d.getUTCDate() + 7);
      return d;
    case "BIWEEKLY":
      d.setUTCDate(d.getUTCDate() + 14);
      return d;
    case "MONTHLY": {
      const day = d.getUTCDate();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + 1);
      const lastDay = daysInMonth(d.getUTCFullYear(), d.getUTCMonth());
      d.setUTCDate(Math.min(day, lastDay));
      return d;
    }
    case "ANNUAL": {
      const day = d.getUTCDate();
      const month = d.getUTCMonth();
      d.setUTCDate(1);
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      d.setUTCMonth(month);
      const lastDay = daysInMonth(d.getUTCFullYear(), month);
      d.setUTCDate(Math.min(day, lastDay));
      return d;
    }
    default:
      return d;
  }
}
