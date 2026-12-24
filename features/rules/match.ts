// Reglas automáticas de categoría. Sin nada del servidor: se usa en el formulario
// (elige la categoría mientras escribes) y al importar un archivo del banco.

export interface RuleLite {
  id: string;
  keyword: string;
  categoryId: string;
}

/** Minúsculas y sin tildes, para que "Café" y "cafe" coincidan. */
export function normalizeText(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** Regla que aplica a la descripción; si varias, la de palabra más larga (más específica). */
export function matchRule<T extends RuleLite>(description: string, rules: T[]): T | null {
  const text = normalizeText(description);
  if (!text) return null;
  let best: T | null = null;
  for (const rule of rules) {
    const kw = normalizeText(rule.keyword);
    if (kw && text.includes(kw) && (!best || kw.length > normalizeText(best.keyword).length)) best = rule;
  }
  return best;
}
