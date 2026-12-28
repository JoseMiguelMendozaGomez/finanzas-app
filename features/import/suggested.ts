import { DEFAULT_CATEGORY_ICON, getDefaultCategories } from "@/features/transactions/default-categories";

/**
 * Categorías sugeridas en la importación cuando la cuenta aún no las tiene.
 * En la vista previa van como "new:<Nombre>" y el servidor las crea al importar
 * (solo nombres de esta lista: nada que escriba la persona).
 */
export const NEW_CATEGORY_PREFIX = "new:";
export const FALLBACK_CATEGORY = "Otros";

type Kind = "INCOME" | "EXPENSE";

export function suggestedCategoryNames(type: Kind): string[] {
  return [...getDefaultCategories(type).map((c) => c.name), FALLBACK_CATEGORY];
}

/** Datos para crear una sugerida, o null si el nombre no es de la lista. */
export function suggestedCategory(type: Kind, name: string): { name: string; icon: string; color?: string } | null {
  const def = getDefaultCategories(type).find((c) => c.name === name);
  if (def) return { name: def.name, icon: def.icon, color: def.color };
  return name === FALLBACK_CATEGORY ? { name, icon: DEFAULT_CATEGORY_ICON } : null;
}
