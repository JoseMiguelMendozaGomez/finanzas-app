import { saveOrShare } from "./save";

/** Convierte filas en CSV (RFC 4180): comillas dobles cuando hace falta. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = cell == null ? "" : String(cell);
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\r\n");
}

/** Descarga un CSV en el navegador. El BOM hace que Excel lea bien las tildes. */
export function downloadCsv(filename: string, csv: string) {
  return saveOrShare(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }), filename);
}
