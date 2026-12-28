// Categoría sugerida para un gasto capturado. Reutiliza las reglas automáticas de la app
// (features/rules/match.ts: "si la descripción contiene X → categoría Y") y, si ninguna
// aplica, la categoría con la que la persona confirmó antes ese mismo comercio.
import { matchRule, type RuleLite } from "@/features/rules/match";

export interface ExpenseRule extends RuleLite {
  categoryType: "INCOME" | "EXPENSE";
}

export function suggestCategoryId(
  merchant: string,
  rules: ExpenseRule[],
  lastCategoryForMerchant?: string | null
): string | null {
  const rule = matchRule(merchant, rules.filter((r) => r.categoryType === "EXPENSE"));
  return rule?.categoryId ?? lastCategoryForMerchant ?? null;
}
