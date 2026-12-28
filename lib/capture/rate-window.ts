// Límite por hora con ventana fija, guardado en la fila CaptureToken (los limitadores de
// Cloudflare solo cuentan por 10 o 60 segundos). La versión SQL atómica está en repo.ts;
// esta función es la misma regla, para la versión en memoria y las pruebas.

export const CAPTURE_LIMIT_PER_HOUR = 60;
export const RATE_WINDOW_MS = 60 * 60 * 1000;

export function nextRateWindow(start: Date | null, count: number, now: Date) {
  const expired = !start || now.getTime() - start.getTime() >= RATE_WINDOW_MS;
  return expired ? { start: now, count: 1 } : { start, count: count + 1 };
}

export const overLimit = (count: number, limit = CAPTURE_LIMIT_PER_HOUR) => count > limit;
