// Qué avisos de pago tocan hoy. Módulo puro (sin base ni red) para probarlo con fechas simuladas.
import { nextPaymentDate } from "@/features/wallets/balances";
import { dateFromParts, dayParts, zonedNow, type DayParts } from "@/lib/utils/timezone";
import type { PushPayload } from "@/lib/push/payload";

/** Los recordatorios salen entre las 9:00 y las 9:59 hora local (el cron corre cada hora en punto). */
export const SEND_HOUR = 9;

export function localHour(now: Date, timeZone: string | null): number {
  return zonedNow(timeZone ?? "America/Panama", now).getUTCHours();
}

export function inSendWindow(now: Date, timeZone: string | null): boolean {
  return localHour(now, timeZone) === SEND_HOUR;
}

/** Hoy en la zona de la persona. */
export function localToday(now: Date, timeZone: string | null): DayParts {
  return dayParts(zonedNow(timeZone ?? "America/Panama", now));
}

export function dayKey(d: DayParts): string {
  return `${d.year}-${String(d.month + 1).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

export function monthKey(d: DayParts): string {
  return dayKey(d).slice(0, 7);
}

/** Días desde hoy hasta la fecha (que se guarda a medianoche o mediodía UTC del día elegido). */
export function daysUntil(date: Date, today: DayParts): number {
  const due = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((due - Date.UTC(today.year, today.month, today.day)) / 86_400_000);
}

export interface ReminderInput {
  id: string;
  title: string;
  dueDate: Date;
  status: "PENDING" | "PAID";
  /** Los de tarjeta se avisan con su propia regla (3 días antes). */
  walletId: string | null;
}

export interface CardInput {
  id: string;
  name: string;
  paymentDay: number;
  /** Su recordatorio "Pagar tarjeta": si ya se marcó pagado, apunta al mes siguiente. */
  reminderDueDate: Date | null;
}

export interface PaymentAlert {
  kind: "reminder-1" | "reminder-0" | "card-3" | "card-0";
  refId: string;
  payload: PushPayload;
}

/**
 * Recordatorios: el día antes y el mismo día. Tarjetas: 3 días antes del día de pago y el mismo día.
 * Sin montos (se ven en la pantalla bloqueada).
 */
export function selectPaymentAlerts(today: DayParts, reminders: ReminderInput[], cards: CardInput[]): PaymentAlert[] {
  const alerts: PaymentAlert[] = [];

  for (const r of reminders) {
    if (r.status !== "PENDING" || r.walletId) continue;
    const days = daysUntil(r.dueDate, today);
    if (days !== 0 && days !== 1) continue;
    alerts.push({
      kind: days === 1 ? "reminder-1" : "reminder-0",
      refId: r.id,
      payload: {
        title: `${days === 1 ? "Mañana vence" : "Hoy vence"}: ${r.title}`,
        body: "Toca para verlo en tus recordatorios.",
        url: "/recordatorios",
        tag: `recordatorio-${r.id}`,
      },
    });
  }

  const todayDate = dateFromParts(today);
  for (const c of cards) {
    const next = nextPaymentDate(c.paymentDay, todayDate);
    // Ya marcó pagado este mes: su recordatorio pasó al mes siguiente.
    if (c.reminderDueDate && daysUntil(c.reminderDueDate, today) > daysUntil(next, today)) continue;
    const days = daysUntil(next, today);
    if (days !== 0 && days !== 3) continue;
    alerts.push({
      kind: days === 3 ? "card-3" : "card-0",
      refId: c.id,
      payload: {
        title: days === 3 ? `En 3 días: pago de tu tarjeta ${c.name}` : `Hoy es el pago de tu tarjeta ${c.name}`,
        body: "Toca para ver cuánto te toca pagar.",
        url: "/cuentas",
        tag: `tarjeta-${c.id}`,
      },
    });
  }

  return alerts;
}

export interface BudgetInput {
  /** Categoría, o "total" para el tope del mes. */
  refId: string;
  name: string;
  pct: number;
}

export interface BudgetAlert {
  level: 80 | 100;
  refId: string;
  payload: PushPayload;
}

/** Presupuestos que pasaron el 80% o el 100% (el aviso de 100 reemplaza al de 80). */
export function selectBudgetAlerts(items: BudgetInput[]): BudgetAlert[] {
  return items.flatMap((b): BudgetAlert[] => {
    if (b.pct < 80) return [];
    const isTotal = b.refId === "total";
    const what = isTotal ? "tu tope de gasto del mes" : b.name;
    const level = b.pct >= 100 ? 100 : 80;
    return [
      {
        level,
        refId: b.refId,
        payload: {
          title: level === 100 ? `Llegaste al límite de ${what}` : `Llevas el 80% de ${what} este mes`,
          body: level === 100 ? "Revisa tus presupuestos para ver cómo vas." : "Te queda poco de lo que planeaste.",
          url: "/categorias",
          tag: `presupuesto-${b.refId}`,
        },
      },
    ];
  });
}

/**
 * Anti-duplicados: marca el aviso como enviado ANTES de mandarlo; si ya estaba marcado, no se manda.
 * `claim` devuelve false si (usuario, tipo, id, día) ya existía.
 */
export async function deliverOnce<T extends { kind: string; refId: string; payload: PushPayload }>(
  alerts: T[],
  key: string,
  claim: (kind: string, refId: string, dayKey: string) => Promise<boolean>,
  send: (payload: PushPayload) => Promise<number>
): Promise<number> {
  let sent = 0;
  for (const a of alerts) {
    if (!(await claim(a.kind, a.refId, key))) continue;
    sent += await send(a.payload);
  }
  return sent;
}

/** Aviso de la noche: entre las 20:00 y las 20:59 hora local. */
export const EVENING_HOUR = 20;

export function inEveningWindow(now: Date, timeZone: string | null): boolean {
  return localHour(now, timeZone) === EVENING_HOUR;
}

export interface EveningAlert {
  kind: "evening";
  refId: string;
  payload: PushPayload;
}

/** "¿Gastaste algo hoy?" solo si ese día no anotó ningún gasto (si ya anotó, no se molesta). */
export function selectEveningAlert(expensesToday: number): EveningAlert[] {
  if (expensesToday > 0) return [];
  return [
    {
      kind: "evening",
      refId: "dia",
      payload: {
        title: "¿Gastaste algo hoy?",
        body: "Anótalo en un toque antes de que se te olvide.",
        url: "/anotar",
        tag: "noche",
      },
    },
  ];
}
