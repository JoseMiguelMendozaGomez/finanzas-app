import { test } from "node:test";
import assert from "node:assert/strict";
import { FALLBACK_CATEGORY, suggestedCategory, suggestedCategoryNames } from "@/features/import/suggested";

test("importar: sugeridas de gasto incluyen las de siempre y «Otros»", () => {
  const names = suggestedCategoryNames("EXPENSE");
  assert.ok(names.includes("Comida"));
  assert.ok(names.includes(FALLBACK_CATEGORY));
  assert.ok(suggestedCategoryNames("INCOME").includes("Salario"));
});

test("importar: solo se crean nombres de la lista, del tipo correcto", () => {
  assert.deepEqual(suggestedCategory("EXPENSE", "Comida")?.name, "Comida");
  assert.equal(suggestedCategory("INCOME", "Otros")?.icon, "other");
  assert.equal(suggestedCategory("EXPENSE", "Salario"), null); // de ingreso, no de gasto
  assert.equal(suggestedCategory("EXPENSE", "Cualquier cosa"), null);
  assert.equal(suggestedCategory("EXPENSE", "comida"), null); // exacto, sin variantes
});
