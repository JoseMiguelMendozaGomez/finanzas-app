import { test } from "node:test";
import assert from "node:assert/strict";
import { getMonthOccurrences, getAllTimeTotal, type TransactionItem } from "@/features/transactions/recurrence";
import { tx, day, iso } from "./helpers";

const datesIn = (ts: TransactionItem[], y: number, m: number) => getMonthOccurrences(ts, y, m).map((o) => iso(o.date));

test("mensual del 31: cada mes cae en su último día, sin correrse", () => {
  const rent = [tx({ amount: 500, date: "2027-01-31", recurring: "MONTHLY" })];
  assert.deepEqual(datesIn(rent, 2027, 1), ["2027-02-28"]);
  assert.deepEqual(datesIn(rent, 2027, 2), ["2027-03-31"]);
  assert.deepEqual(datesIn(rent, 2027, 3), ["2027-04-30"]);
  assert.deepEqual(datesIn(rent, 2027, 11), ["2027-12-31"]);
});

test("mensual del 30 en año bisiesto: febrero 29", () => {
  assert.deepEqual(datesIn([tx({ amount: 1, date: "2027-12-30", recurring: "MONTHLY" })], 2028, 1), ["2028-02-29"]);
});

test("anual del 29 de febrero: 28 en años normales y 29 en bisiestos", () => {
  const t = [tx({ amount: 1, date: "2028-02-29", recurring: "ANNUAL" })];
  assert.deepEqual(datesIn(t, 2029, 1), ["2029-02-28"]);
  assert.deepEqual(datesIn(t, 2032, 1), ["2032-02-29"]);
});

test("semanal y quincenal: cuántas veces cae en el mes", () => {
  assert.equal(datesIn([tx({ amount: 1, date: "2027-03-01", recurring: "WEEKLY" })], 2027, 2).length, 5); // 1, 8, 15, 22, 29
  assert.deepEqual(datesIn([tx({ amount: 1, date: "2027-03-01", recurring: "BIWEEKLY" })], 2027, 3), ["2027-04-12", "2027-04-26"]);
});

test("una repetición borrada (excluida) no aparece", () => {
  const t = [tx({ amount: 1, date: "2027-01-10", recurring: "MONTHLY", excluded: ["2027-02-10"] })];
  assert.deepEqual(datesIn(t, 2027, 1), []);
  assert.deepEqual(datesIn(t, 2027, 2), ["2027-03-10"]);
});

test("total acumulado: sueldo mensual cuenta cada mes hasta hoy, no a futuro", () => {
  const t = [tx({ type: "INCOME", amount: 1000.1, date: "2027-01-15", recurring: "MONTHLY" })];
  assert.equal(getAllTimeTotal(t, "INCOME", day("2027-04-20")), 4000.4);
});
