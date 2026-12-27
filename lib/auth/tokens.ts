import { createHash, randomBytes } from "crypto";

/**
 * Enlaces de un solo uso (recuperar contraseña, verificar correo). En la base se guarda solo
 * el hash SHA-256: si alguien leyera la tabla, no podría usar los enlaces.
 */
export function newToken() {
  const token = randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Prefijo para separar los enlaces de verificación de los de recuperación en la misma tabla. */
export const VERIFY_PREFIX = "verify:";
