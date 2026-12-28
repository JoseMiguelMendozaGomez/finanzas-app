// Clave del atajo de Apple Pay: "ivz_" + 32 bytes aleatorios en base64url (43 caracteres).
// Se muestra una vez; en la base queda solo su SHA-256. La dirección de correo personal
// usa 16 caracteres [a-z0-9] (los correos no distinguen mayúsculas).
import { createHash, randomBytes, randomInt } from "node:crypto";
import { safeEqual } from "@/lib/security/safe-equal";

export const TOKEN_PREFIX = "ivz_";
const TOKEN_RE = /^ivz_[A-Za-z0-9_-]{43}$/;
const ALIAS_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
export const ALIAS_LENGTH = 16;
export const ALIAS_RE = /^[a-z0-9]{16}$/;

export function hashCaptureToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateCaptureToken(): { token: string; hash: string; prefix: string } {
  const random = randomBytes(32).toString("base64url");
  const token = TOKEN_PREFIX + random;
  return { token, hash: hashCaptureToken(token), prefix: random.slice(0, 6) };
}

export function generateEmailAlias(): string {
  let out = "";
  for (let i = 0; i < ALIAS_LENGTH; i++) out += ALIAS_ALPHABET[randomInt(ALIAS_ALPHABET.length)];
  return out;
}

/** Saca la clave de "Authorization: Bearer ivz_...". Null si falta o no tiene la forma. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const m = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return m && TOKEN_RE.test(m[1]) ? m[1] : null;
}

export interface StoredToken {
  id: string;
  userId: string;
  tokenHash: string | null;
  revokedAt: Date | null;
}

/**
 * Busca la clave por su hash (índice único: la búsqueda no revela nada de la clave) y la
 * vuelve a comparar en tiempo constante. Null si no existe, está revocada o no coincide.
 */
export async function verifyCaptureToken<T extends StoredToken>(
  token: string | null,
  findByHash: (hash: string) => Promise<T | null>
): Promise<T | null> {
  if (!token || !TOKEN_RE.test(token)) return null;
  const hash = hashCaptureToken(token);
  const row = await findByHash(hash);
  if (!row || !row.tokenHash || row.revokedAt) return null;
  return (await safeEqual(row.tokenHash, hash)) ? row : null;
}
