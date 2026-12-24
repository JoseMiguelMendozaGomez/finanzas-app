// Zona horaria de la persona. El navegador la guarda en una cookie (script en app/layout.tsx)
// y el servidor la usa para saber qué día y mes es "hoy" para ella. El servidor (Cloudflare)
// corre en UTC: sin esto, a las 8 p. m. del 31 en Panamá el servidor ya estaría en el mes siguiente.
// Módulo neutro (sin "use client" ni APIs de servidor): lo usan ambos lados.

export const DEFAULT_TIME_ZONE = "America/Panama";
export const TIME_ZONE_COOKIE = "inverza-tz";

/** Devuelve la zona si es válida; si no, la de Panamá. */
export function safeTimeZone(tz?: string | null): string {
  if (tz) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return tz;
    } catch {
      // zona inválida
    }
  }
  return DEFAULT_TIME_ZONE;
}

/**
 * "Ahora" tal como lo marca el reloj en `tz`, guardado en los campos UTC del Date:
 * getUTCFullYear/getUTCMonth/getUTCDate/getUTCHours = fecha y hora allá.
 * Es el mismo formato de las fechas de los movimientos (medianoche UTC del día elegido),
 * así que se comparan directo.
 */
export function zonedNow(tz: string, now: Date = new Date()): Date {
  const parts: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(tz),
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now)) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second));
}

export interface DayParts {
  year: number;
  /** 0 = enero */
  month: number;
  day: number;
}

export function dayParts(zoned: Date): DayParts {
  return { year: zoned.getUTCFullYear(), month: zoned.getUTCMonth(), day: zoned.getUTCDate() };
}

/** Mediodía UTC de ese día: un Date seguro para las funciones que leen campos UTC. */
export function dateFromParts({ year, month, day }: DayParts): Date {
  return new Date(Date.UTC(year, month, day, 12));
}

/** Guarda la zona del navegador en una cookie (va como script en el <body>). */
export const TIME_ZONE_SCRIPT = `try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(z&&document.cookie.indexOf("${TIME_ZONE_COOKIE}="+encodeURIComponent(z))<0)document.cookie="${TIME_ZONE_COOKIE}="+encodeURIComponent(z)+";path=/;max-age=31536000;samesite=lax"}catch(e){}`;
