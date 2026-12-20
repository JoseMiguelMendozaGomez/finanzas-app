export type CategoryIconName =
  | "salary"
  | "bonus"
  | "thirteenth"
  | "voucher"
  | "loan"
  | "food"
  | "transport"
  | "home"
  | "utilities"
  | "entertainment"
  | "health"
  | "other";

export interface DefaultCategory {
  name: string;
  icon: CategoryIconName;
  color: string;
}

export const DEFAULT_INCOME_CATEGORIES: DefaultCategory[] = [
  // Colores de lib/theme/palette.ts (CATEGORY_COLORS).
  { name: "Salario", icon: "salary", color: "#853a77" },
  { name: "Décimo", icon: "thirteenth", color: "#ba64a9" },
  { name: "Aguinaldo", icon: "bonus", color: "#7d5ab5" },
  { name: "Bono", icon: "bonus", color: "#c76b3f" },
  { name: "Vale", icon: "voucher", color: "#bc7600" },
];

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = [
  { name: "Comida", icon: "food", color: "#c76b3f" },
  { name: "Transporte", icon: "transport", color: "#777175" },
  { name: "Vivienda", icon: "home", color: "#853a77" },
  { name: "Servicios", icon: "utilities", color: "#7d5ab5" },
  { name: "Entretenimiento", icon: "entertainment", color: "#ba64a9" },
  { name: "Salud", icon: "health", color: "#008655" },
];

export const DEFAULT_CATEGORY_ICON: CategoryIconName = "other";

export function getDefaultCategories(
  type: "INCOME" | "EXPENSE"
): DefaultCategory[] {
  return type === "INCOME"
    ? DEFAULT_INCOME_CATEGORIES
    : DEFAULT_EXPENSE_CATEGORIES;
}

export const CATEGORY_ICON_NAMES: CategoryIconName[] = [
  "salary",
  "bonus",
  "thirteenth",
  "voucher",
  "loan",
  "food",
  "transport",
  "home",
  "utilities",
  "entertainment",
  "health",
  "other",
];
