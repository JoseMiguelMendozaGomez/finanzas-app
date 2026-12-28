// Monto de una compra capturada, en centavos (entero: sin errores de punto flotante).
// Acepta número (lo que manda el atajo de Apple Pay) o texto tolerante:
// "$4.50", "B/. 4.50", "4,50", "USD 4.50", "1,234.56", "1.234,56", "4.50 US$".
// Devuelve null si no es un monto claro (vacío, negativo, más de 2 decimales, letras sueltas).

/** Monedas y símbolos que se quitan antes de leer el número. */
const CURRENCY = /(?:US\$|USD|PAB|B\/\.?|BAL|\$|dolares|dólares|balboas)/gi;

/** Centavos a partir de un número, o null si no es un monto válido con hasta 2 decimales. */
function fromNumber(n: number): number | null {
  if (!Number.isFinite(n) || n < 0) return null;
  const cents = Math.round(n * 100);
  // 4.505 no es un monto: más de dos decimales.
  if (Math.abs(n * 100 - cents) > 1e-6) return null;
  return Number.isSafeInteger(cents) ? cents : null;
}

/** "1234" + "5" → 123450 (sin pasar por float). */
function joinCents(intPart: string, frac: string): number | null {
  if (!/^\d+$/.test(intPart) || !/^\d{0,2}$/.test(frac)) return null;
  const cents = Number(intPart) * 100 + Number(frac.padEnd(2, "0") || "0");
  return Number.isSafeInteger(cents) ? cents : null;
}

export function parseAmountCents(input: unknown): number | null {
  if (typeof input === "number") return fromNumber(input);
  if (typeof input !== "string") return null;
  if (input.length > 40) return null;

  let s = input.replace(/[\u00a0\u202f\s]/g, "").replace(CURRENCY, "");
  if (s.startsWith("+")) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");

  // Con punto y coma: el que va último es el decimal; el otro, separador de miles.
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    const thousands = dec === "." ? "," : ".";
    const [intRaw, frac, extra] = s.split(dec);
    if (extra !== undefined) return null;
    if (!/^\d{1,3}(?:[.,]\d{3})*$/.test(intRaw) || intRaw.includes(dec)) return null;
    return joinCents(intRaw.split(thousands).join(""), frac);
  }

  const sep = lastDot >= 0 ? "." : lastComma >= 0 ? "," : null;
  if (!sep) return joinCents(s, "");
  const parts = s.split(sep);
  // Un solo separador con 1 o 2 dígitos después: es decimal ("4.50", "4,5").
  if (parts.length === 2 && parts[1].length <= 2) return joinCents(parts[0] || "0", parts[1]);
  // Un solo punto con 3 dígitos ("4.505") es ambiguo: en Panamá el punto es decimal. Se rechaza.
  if (sep === "." && parts.length === 2) return null;
  // Grupos de 3: separador de miles ("1,234", "1.234.567").
  if (/^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((p) => /^\d{3}$/.test(p))) return joinCents(parts.join(""), "");
  return null;
}

/** Moneda que indica el texto: "PAB" si dice B/. o balboas; si no, "USD". */
export function detectCurrency(input: unknown): "USD" | "PAB" {
  return typeof input === "string" && /B\/|PAB|balboa/i.test(input) ? "PAB" : "USD";
}

/** Límite de un gasto capturado: 100 000 (en centavos). */
export const MAX_CAPTURE_CENTS = 100_000 * 100;
