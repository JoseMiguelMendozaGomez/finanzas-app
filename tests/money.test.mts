import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBudgetProgress, computeTotalBudget } from "@/features/budgets/progress";
import { computeCategoryBreakdown, computeReportSummary } from "@/features/reports/aggregate";
import { buildOverview } from "@/features/dashboard/overview";
import { tx, day } from "./helpers";

const cats = [{ id: "comida", name: "Comida", icon: null, color: null }];

test("centavos exactos: 0.10 + 0.20 = 0.30 (sin 0.30000000000000004)", () => {
  const ts = [tx({ amount: 0.1, date: "2027-05-02" }), tx({ amount: 0.2, date: "2027-05-03" })];
  assert.equal(computeCategoryBreakdown(ts, "EXPENSE", 2027, 4)[0].total, 0.3);
});

test("muchos gastos pequeños suman exacto", () => {
  const ts = Array.from({ length: 1000 }, (_, i) => tx({ amount: 0.07, date: `2027-05-${String((i % 28) + 1).padStart(2, "0")}` }));
  assert.equal(computeCategoryBreakdown(ts, "EXPENSE", 2027, 4)[0].total, 70);
  assert.equal(computeReportSummary(ts, 2027, 4).expense, 70);
});

test("presupuesto justo en el tope = 100 %, no «te pasaste»", () => {
  const ts = [tx({ amount: 0.1, date: "2027-05-02" }), tx({ amount: 0.2, date: "2027-05-03" })];
  const [p] = computeBudgetProgress(ts, [{ categoryId: "comida", amount: 0.3 }], cats, 2027, 4);
  assert.equal(p.spent, 0.3);
  assert.equal(p.pct, 100);
  assert.equal(p.status, "warning");
  const total = computeTotalBudget(ts, 0.3, 2027, 4)!;
  assert.equal(total.status, "warning");
});

test("presupuesto: avisos a 80 % y pasado a más de 100 %", () => {
  const b = (spent: number) => computeBudgetProgress([tx({ amount: spent, date: "2027-05-02" })], [{ categoryId: "comida", amount: 100 }], cats, 2027, 4)[0].status;
  assert.equal(b(79.99), "ok");
  assert.equal(b(80), "warning");
  assert.equal(b(100), "warning");
  assert.equal(b(100.01), "over");
});

test("gasto recurrente cuenta en el presupuesto de cada mes", () => {
  const ts = [tx({ amount: 45.5, date: "2027-01-05", recurring: "MONTHLY" })];
  assert.equal(computeBudgetProgress(ts, [{ categoryId: "comida", amount: 91 }], cats, 2027, 6)[0].pct, 50);
});

test("inicio: el mes en curso se compara hasta el mismo día del mes pasado", () => {
  const ts = [
    tx({ amount: 10, date: "2027-04-05" }),
    tx({ amount: 99, date: "2027-04-25" }), // después del día 10 del mes pasado: no cuenta
    tx({ amount: 20.2, date: "2027-05-03" }),
    tx({ amount: 0.1, date: "2027-05-09" }),
    tx({ type: "INCOME", amount: 1500, date: "2027-05-01" }),
  ];
  const o = buildOverview(ts, day("2027-05-10"));
  assert.equal(o.year, 2027);
  assert.equal(o.month, 4);
  assert.equal(o.day, 10);
  assert.equal(o.current.expense, 20.3);
  assert.equal(o.current.income, 1500);
  assert.equal(o.previous.expense, 10);
});
