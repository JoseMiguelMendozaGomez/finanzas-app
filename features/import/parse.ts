// Lectura de un CSV del banco en el navegador. Sin nada del servidor.

/** Texto del archivo: UTF-8 y, si no lo es, Windows-1252 (Excel en español suele guardar así). */
export async function readFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** Separador más probable mirando las primeras líneas. */
export function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
  let best = ",";
  let bestScore = -1;
  for (const d of [",", ";", "\t", "|"]) {
    const counts = lines.map((l) => splitLine(l, d).length);
    const min = Math.min(...counts);
    const consistent = counts.every((c) => c === counts[0]);
    const score = min > 1 ? min + (consistent ? 100 : 0) : 0;
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

function splitLine(line: string, d: string): string[] {
  return parseCsv(line, d)[0] ?? [];
}

/** CSV con comillas (RFC 4180), con el separador dado. */
export function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

/**
 * Monto escrito como sea: "1,234.56", "1.234,56", "$-12.30", "(12.30)", "12.30-".
 * Devuelve null si no es un número.
 */
export function parseAmount(raw: string): number | null {
  // Sin símbolo de moneda delante o detrás ("B/. 45.00", "$12", "12 USD").
  let s = raw.trim().replace(/^[^\d(\-]+/, "").replace(/[^\d)\-]+$/, "");
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.endsWith("-")) {
    negative = true;
    s = s.slice(0, -1);
  }
  s = s.replace(/[^\d.,-]/g, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  }
  if (!/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // El último separador es el decimal.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const decimals = s.length - lastComma - 1;
    // Una sola coma sin 3 dígitos después es decimal ("12,5", "25,50"); si no, miles ("1,250").
    s = decimals !== 3 && s.split(",").length === 2 ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (s.split(".").length > 2) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

export type DateFormat = "DMY" | "MDY" | "YMD";

export const DATE_FORMAT_LABELS: Record<DateFormat, string> = {
  DMY: "Día/Mes/Año (31/12/2026)",
  MDY: "Mes/Día/Año (12/31/2026)",
  YMD: "Año-Mes-Día (2026-12-31)",
};

function dateParts(raw: string): number[] | null {
  const m = raw.trim().match(/^(\d{1,4})[/\-.](\d{1,2})[/\-.](\d{1,4})/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Formato de fecha más probable mirando varias fechas de la columna. */
export function detectDateFormat(samples: string[]): DateFormat {
  let firstOver12 = false;
  let secondOver12 = false;
  for (const s of samples) {
    const p = dateParts(s);
    if (!p) continue;
    if (String(p[0]).length === 4) return "YMD";
    if (p[0] > 12) firstOver12 = true;
    if (p[1] > 12) secondOver12 = true;
  }
  if (secondOver12 && !firstOver12) return "MDY";
  return "DMY"; // lo normal en Panamá
}

/** "AAAA-MM-DD" o null si no es una fecha válida. */
export function parseDate(raw: string, format: DateFormat): string | null {
  const p = dateParts(raw);
  if (!p) return null;
  const [y0, m, d] = format === "YMD" ? p : format === "DMY" ? [p[2], p[1], p[0]] : [p[2], p[0], p[1]];
  const y = y0 < 100 ? y0 + 2000 : y0;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/** Clave para detectar movimientos repetidos: fecha + monto + tipo. */
export function duplicateKey(date: string, amount: number, type: "INCOME" | "EXPENSE") {
  return `${date}|${amount.toFixed(2)}|${type}`;
}

/** Adivina qué columna es cuál por el nombre del encabezado. */
export function guessColumns(header: string[]) {
  const norm = header.map((h) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const find = (...words: string[]) => norm.findIndex((h) => words.some((w) => h.includes(w)));
  return {
    date: find("fecha", "date"),
    description: find("descrip", "concepto", "detalle", "referencia", "description", "memo"),
    amount: find("monto", "importe", "valor", "amount"),
    debit: find("debito", "cargo", "retiro", "debit"),
    credit: find("credito", "abono", "deposito", "credit"),
  };
}
