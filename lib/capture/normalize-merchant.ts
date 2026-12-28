// Nombre del comercio, limpio para mostrar y normalizado para comparar.
// "SUPER 99 #123 *ABC12" y "Super 99" deben verse como el mismo comercio.

export const MAX_MERCHANT = 120;

/** Para mostrar: sin caracteres de control, espacios colapsados, máximo 120. */
export function cleanMerchant(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MERCHANT);
}

/**
 * Para comparar: minúsculas, sin tildes, sin sufijos de terminal ("*123", "*TRIP"),
 * sin números de sucursal ("#12", "No. 5", "suc 3", números sueltos) ni puntuación.
 * Conserva los números pegados al nombre ("super99") y, si todo era número, el original.
 */
export function normalizeMerchant(raw: string): string {
  const base = cleanMerchant(raw)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const cleaned = base
    .replace(/\*.*$/, " ") // "amzn mktp us*2k4" → "amzn mktp us"
    .replace(/\b(?:sucursal|suc|no|nro|num|tienda|store|local)\.?\s*#?\s*\d+\b/g, " ")
    .replace(/#\s*\d+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b\d+\b/g, " ") // números sueltos: sucursal, terminal
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned) return cleaned;
  return base.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function bigrams(s: string): string[] {
  const t = s.replace(/\s+/g, "");
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

/** Dice de bigramas (0 a 1). */
function dice(a: string, b: string): number {
  const x = bigrams(a);
  const y = bigrams(b);
  if (!x.length || !y.length) return 0;
  const counts = new Map<string, number>();
  for (const g of x) counts.set(g, (counts.get(g) ?? 0) + 1);
  let hits = 0;
  for (const g of y) {
    const c = counts.get(g) ?? 0;
    if (c > 0) {
      hits++;
      counts.set(g, c - 1);
    }
  }
  return (2 * hits) / (x.length + y.length);
}

/**
 * ¿Dos nombres normalizados son el mismo comercio? Apple Pay dice "Super 99" y el banco
 * "SUPER 99 VIA ESPANA": uno contiene al otro, comparten la primera palabra larga, o se
 * parecen mucho letra por letra.
 */
export function similarMerchants(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const compactShort = short.replace(/\s+/g, "");
  if (compactShort.length >= 3 && long.replace(/\s+/g, "").includes(compactShort)) return true;
  const firstA = a.split(" ")[0];
  const firstB = b.split(" ")[0];
  if (firstA.length >= 4 && firstA === firstB) return true;
  return dice(a, b) >= 0.7;
}
