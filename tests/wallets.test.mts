import { test } from "node:test";
import assert from "node:assert/strict";
import { computeWalletBalances, computeCardStatus, cardCycle, nextPaymentDate, netWorth, type WalletLite } from "@/features/wallets/balances";
import { tx, day, iso } from "./helpers";

const w = (p: Partial<WalletLite> & { id: string }): WalletLite => ({
  name: p.id, kind: "BANK", initialBalance: 0, creditLimit: null, statementDay: null, paymentDay: null, archived: false, ...p,
});
const tr = (amount: number, date: string, from: string, to: string) => ({ id: `${from}-${to}-${date}`, amount, date: new Date(`${date}T00:00:00Z`), fromWalletId: from, toWalletId: to });

test("saldos: saldo inicial + ingresos − gastos ± transferencias, al centavo", () => {
  const wallets = [w({ id: "banco", initialBalance: 1000.1 }), w({ id: "cash", kind: "CASH", initialBalance: 0.2 })];
  const ts = [
    tx({ amount: 0.3, date: "2027-05-02", walletId: "banco" }),
    tx({ type: "INCOME", amount: 1500.55, date: "2027-05-01", walletId: "banco" }),
    tx({ amount: 5, date: "2027-05-03", walletId: null }), // sin cuenta: no toca saldos
  ];
  const b = computeWalletBalances(wallets, ts, [tr(100.15, "2027-05-04", "banco", "cash")], day("2027-05-10"));
  assert.equal(b.get("banco"), 2400.2);
  assert.equal(b.get("cash"), 100.35);
  assert.equal(netWorth(wallets, b), 2500.55);
});

test("saldos: movimientos y transferencias con fecha futura todavía no cuentan", () => {
  const wallets = [w({ id: "banco", initialBalance: 100 })];
  const ts = [tx({ amount: 30, date: "2027-05-20", walletId: "banco" }), tx({ amount: 10, date: "2027-05-10", walletId: "banco" })];
  const b = computeWalletBalances(wallets, ts, [tr(50, "2027-05-11", "banco", "otra")], day("2027-05-10"));
  assert.equal(b.get("banco"), 90);
});

test("saldos: un gasto mensual resta una vez por cada mes ya pasado", () => {
  const b = computeWalletBalances([w({ id: "banco", initialBalance: 1000 })], [tx({ amount: 99.99, date: "2027-01-31", recurring: "MONTHLY", walletId: "banco" })], [], day("2027-04-30"));
  assert.equal(b.get("banco"), 600.04); // ene 31, feb 28, mar 31, abr 30
});

test("ciclo de tarjeta: corte 25 y pago 10 del mes siguiente", () => {
  const c = cardCycle(25, 10, day("2027-05-27"));
  assert.equal(iso(c.lastStatement), "2027-05-25");
  assert.equal(iso(c.nextStatement), "2027-06-25");
  assert.equal(iso(c.paymentDue), "2027-06-10");
  const before = cardCycle(25, 10, day("2027-05-20"));
  assert.equal(iso(before.lastStatement), "2027-04-25");
  assert.equal(iso(before.paymentDue), "2027-05-10");
});

test("ciclo de tarjeta: corte 31 en febrero y cambio de año", () => {
  assert.equal(iso(cardCycle(31, 15, day("2027-03-05")).lastStatement), "2027-02-28");
  const jan = cardCycle(28, 15, day("2027-01-10"));
  assert.equal(iso(jan.lastStatement), "2026-12-28");
  assert.equal(iso(jan.paymentDue), "2027-01-15");
});

test("próxima fecha de pago: hoy cuenta; si ya pasó, el mes siguiente (y día 31 → fin de mes)", () => {
  assert.equal(iso(nextPaymentDate(10, day("2027-05-10"))), "2027-05-10");
  assert.equal(iso(nextPaymentDate(10, day("2027-05-11"))), "2027-06-10");
  assert.equal(iso(nextPaymentDate(31, day("2027-02-01"))), "2027-02-28");
  assert.equal(iso(nextPaymentDate(5, day("2027-12-20"))), "2028-01-05");
});

test("tarjeta: deuda, disponible, gasto del ciclo y lo que toca pagar", () => {
  const card = w({ id: "visa", kind: "CREDIT_CARD", initialBalance: -151, creditLimit: 1000, statementDay: 25, paymentDay: 10 });
  const ts = [
    tx({ amount: 40.1, date: "2027-04-20", walletId: "visa" }), // antes del corte del 25-abr
    tx({ amount: 25.25, date: "2027-04-28", walletId: "visa" }), // ciclo abierto
  ];
  const transfers = [tr(51, "2027-05-02", "banco", "visa")];
  const today = day("2027-05-05");
  const balance = computeWalletBalances([card], ts, transfers, today).get("visa")!;
  assert.equal(balance, -165.35);
  const s = computeCardStatus(card, balance, ts, transfers, today);
  assert.equal(s.debt, 165.35);
  assert.equal(s.available, 834.65);
  assert.equal(s.cycleSpent, 25.25);
  assert.equal(s.statementAmount, 191.1); // 151 + 40.10 al corte
  assert.equal(s.paidSinceStatement, 51);
  assert.equal(s.toPay, 140.1);
});

test("tarjeta: pagar todo deja «a pagar» en 0 y nunca negativo", () => {
  const card = w({ id: "visa", kind: "CREDIT_CARD", initialBalance: -100, creditLimit: 500, statementDay: 25, paymentDay: 10 });
  const transfers = [tr(150, "2027-05-01", "banco", "visa")];
  const balance = computeWalletBalances([card], [], transfers, day("2027-05-05")).get("visa")!;
  const s = computeCardStatus(card, balance, [], transfers, day("2027-05-05"));
  assert.equal(balance, 50);
  assert.equal(s.debt, 0);
  assert.equal(s.toPay, 0);
});

test("recordatorio de tarjeta con pago el 31: después de febrero vuelve al 31", () => {
  // Así avanza toggleReminderStatusAction: siguiente pago desde el día después del vencimiento.
  const afterFeb = nextPaymentDate(31, new Date(Date.UTC(2027, 1, 28) + 86_400_000));
  assert.equal(iso(afterFeb), "2027-03-31");
});
