import { z } from "zod";

/** Lo más grande que cabe en las columnas de dinero (Decimal(12, 2)). */
export const MAX_AMOUNT = 9_999_999_999;
export const MAX_AMOUNT_MESSAGE = "Monto demasiado grande";

/** "AAAA-MM-DD" de un día que existe (nada de 30 de febrero) entre 1900 y 2100. */
export function isRealDate(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2100) return false;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

const INVALID_DATE = "Fecha no válida";

/** Fecha obligatoria del formulario (input type="date"). */
export const dateOnly = (required = "Selecciona una fecha") =>
  z.string().min(1, required).refine(isRealDate, INVALID_DATE);

/** Fecha opcional: vacía o una fecha real. */
export const optionalDateOnly = z
  .string()
  .optional()
  .or(z.literal(""))
  .refine((v) => !v || isRealDate(v), INVALID_DATE);
