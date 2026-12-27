// Saldos de cuentas y ciclo de tarjetas de crédito. Sin nada del servidor:
// lo usan tanto las páginas (servidor) como los componentes del navegador.
import { getMonthOccurrences } from "@/features/transactions/recurrence";
import type { TransactionItem } from "@/features/transactions/recurrence";
import { daysInMonth } from "@/lib/utils/dates";
import { addMoney } from "@/lib/money";

export type WalletKindValue = "CASH" | "BANK" | "SAVINGS" | "CREDIT_CARD";

export const WALLET_KIND_LABELS: Record<WalletKindValue, string> = {
  CASH: "Efectivo",
  BANK: "Cuenta bancaria",
  SAVINGS: "Ahorros",
  CREDIT_CARD: "Tarjeta de crédito",
};

export interface WalletLite {
  id: string;
  name: string;
  kind: WalletKindValue;
  initialBalance: number;
  creditLimit: number | null;
  statementDay: number | null;
  paymentDay: number | null;
  archived: boolean;
}

export interface TransferLite {
  id: string;
  amount: number;
  date: Date;
  fromWalletId: string;
  toWalletId: string;
}

type Tx = Pick<TransactionItem, "id" | "type" | "amount" | "date" | "isRecurring" | "recurrenceFrequency" | "excludedDates"> & {
  walletId: string | null;
};

/** Fin del día de hoy (calendario UTC, igual que las fechas guardadas). */
function endOfDay(today: Date) {
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59);
}

/** Todas las ocurrencias (reales + repeticiones) con fecha hasta hoy, de las transacciones dadas. */
export function occurrencesUpTo<T extends Tx>(transactions: T[], today: Date = new Date()) {
  const limit = endOfDay(today);
  const result: { date: Date; transaction: T }[] = [];
  if (transactions.length === 0) return result;

  let year = Infinity;
  let month = 0;
  for (const t of transactions) {
    const d = new Date(t.date);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    if (y < year || (y === year && m < month)) {
      year = y;
      month = m;
    }
  }
  const endYear = today.getUTCFullYear();
  const endMonth = today.getUTCMonth();
  while (year < endYear || (year === endYear && month <= endMonth)) {
    // getMonthOccurrences solo usa los campos de Tx.
    for (const occ of getMonthOccurrences(transactions as unknown as TransactionItem[], year, month)) {
      if (occ.date.getTime() <= limit) result.push({ date: occ.date, transaction: occ.transaction as unknown as T });
    }
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }
  return result;
}

/** Saldo de cada cuenta a hoy. */
export function computeWalletBalances(
  wallets: WalletLite[],
  transactions: Tx[],
  transfers: TransferLite[],
  today: Date = new Date()
): Map<string, number> {
  const balances = new Map(wallets.map((w) => [w.id, w.initialBalance]));
  const add = (id: string | null, v: number) => {
    if (id && balances.has(id)) balances.set(id, addMoney(balances.get(id) ?? 0, v));
  };

  const withWallet = transactions.filter((t) => t.walletId);
  for (const occ of occurrencesUpTo(withWallet, today)) {
    const t = occ.transaction;
    add(t.walletId, t.type === "INCOME" ? t.amount : -t.amount);
  }

  const limit = endOfDay(today);
  for (const tr of transfers) {
    if (new Date(tr.date).getTime() > limit) continue;
    add(tr.fromWalletId, -tr.amount);
    add(tr.toWalletId, tr.amount);
  }

  for (const [id, v] of balances) balances.set(id, Math.round(v * 100) / 100);
  return balances;
}

/** Fecha (UTC) con ese día del mes; si el mes es más corto, el último día. */
function dateWithDay(year: number, month: number, day: number) {
  const y = year + Math.floor(month / 12);
  const m = ((month % 12) + 12) % 12;
  return new Date(Date.UTC(y, m, Math.min(day, daysInMonth(y, m))));
}

export interface CardCycle {
  prevStatement: Date;
  lastStatement: Date;
  nextStatement: Date;
  paymentDue: Date;
}

/** Fechas de corte y pago alrededor de hoy. */
export function cardCycle(statementDay: number, paymentDay: number, today: Date = new Date()): CardCycle {
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  let y = today.getUTCFullYear();
  let m = today.getUTCMonth();
  let lastStatement = dateWithDay(y, m, statementDay);
  if (lastStatement.getTime() > todayUtc) {
    m -= 1;
    lastStatement = dateWithDay(y, m, statementDay);
  }
  y = lastStatement.getUTCFullYear();
  m = lastStatement.getUTCMonth();
  const prevStatement = dateWithDay(y, m - 1, statementDay);
  const nextStatement = dateWithDay(y, m + 1, statementDay);
  let paymentDue = dateWithDay(y, m, paymentDay);
  if (paymentDue.getTime() <= lastStatement.getTime()) paymentDue = dateWithDay(y, m + 1, paymentDay);
  return { prevStatement, lastStatement, nextStatement, paymentDue };
}

/** Próxima fecha de pago desde hoy (incluido): para el recordatorio automático. */
export function nextPaymentDate(paymentDay: number, today: Date = new Date()): Date {
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const candidate = dateWithDay(today.getUTCFullYear(), today.getUTCMonth(), paymentDay);
  return candidate.getTime() >= todayUtc ? candidate : dateWithDay(today.getUTCFullYear(), today.getUTCMonth() + 1, paymentDay);
}

export interface CardStatus {
  debt: number;
  /** Saldo a favor: se pagó más de lo que se debía. */
  credit: number;
  available: number | null;
  cycle: CardCycle | null;
  /** Gastos del ciclo abierto (desde el último corte). */
  cycleSpent: number;
  /** Lo que se debía al último corte, menos lo pagado después: lo que vence en la fecha de pago. */
  toPay: number;
  /** Deuda al último corte (incluye la deuda con que se creó la tarjeta). */
  statementAmount: number;
  paidSinceStatement: number;
}

export function computeCardStatus(
  card: WalletLite,
  balance: number,
  transactions: Tx[],
  transfers: TransferLite[],
  today: Date = new Date()
): CardStatus {
  const debt = Math.max(0, -balance);
  const credit = Math.round(Math.max(0, balance) * 100) / 100;
  const available = card.creditLimit != null ? Math.round((card.creditLimit - debt) * 100) / 100 : null;
  if (!card.statementDay || !card.paymentDay) {
    return { debt, credit, available, cycle: null, cycleSpent: 0, toPay: 0, statementAmount: 0, paidSinceStatement: 0 };
  }
  const cycle = cardCycle(card.statementDay, card.paymentDay, today);
  const last = cycle.lastStatement.getTime();

  let cycleSpent = 0;
  let paidSinceStatement = 0;
  for (const occ of occurrencesUpTo(transactions.filter((t) => t.walletId === card.id), today)) {
    if (occ.date.getTime() <= last) continue;
    const v = occ.transaction.type === "EXPENSE" ? occ.transaction.amount : -occ.transaction.amount;
    if (v > 0) cycleSpent = addMoney(cycleSpent, v);
    else paidSinceStatement = addMoney(paidSinceStatement, -v); // devoluciones o ingresos a la tarjeta
  }
  for (const tr of transfers) {
    if (tr.toWalletId === card.id && new Date(tr.date).getTime() > last) paidSinceStatement = addMoney(paidSinceStatement, tr.amount);
  }
  // Deuda al corte = deuda de hoy - gastos del ciclo + pagos hechos después del corte.
  const statementAmount = Math.max(0, debt - cycleSpent + paidSinceStatement);
  const toPay = Math.max(0, statementAmount - paidSinceStatement);
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    debt: r(debt),
    credit,
    available,
    cycle,
    cycleSpent: r(cycleSpent),
    toPay: r(toPay),
    statementAmount: r(statementAmount),
    paidSinceStatement: r(paidSinceStatement),
  };
}

/** Patrimonio: suma de todas las cuentas activas (las tarjetas restan lo que se debe). */
export function netWorth(wallets: WalletLite[], balances: Map<string, number>) {
  return Math.round(wallets.filter((w) => !w.archived).reduce((s, w) => s + (balances.get(w.id) ?? 0), 0) * 100) / 100;
}
