import { cookies } from "next/headers";
import { TIME_ZONE_COOKIE, safeTimeZone, zonedNow } from "@/lib/utils/timezone";

/** Zona horaria de quien hace la petición (cookie del navegador; si no hay, Panamá). */
export async function getUserTimeZone(): Promise<string> {
  const store = await cookies();
  const raw = store.get(TIME_ZONE_COOKIE)?.value;
  return safeTimeZone(raw ? decodeURIComponent(raw) : null);
}

/** "Ahora" en la zona de la persona (campos UTC = reloj de allá). Ver zonedNow. */
export async function getUserNow(): Promise<Date> {
  return zonedNow(await getUserTimeZone());
}
