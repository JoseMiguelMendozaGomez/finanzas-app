import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Fotos de perfil y de recibos en Cloudflare R2 (binding PHOTOS en wrangler.jsonc).
 *
 * Por qué no en la base: en producción, escribir una imagen por la conexión del
 * Worker al pooler de Supabase cortaba la conexión ("Connection terminated
 * unexpectedly"), y además las fotos eran lo que más espacio ocupaba.
 *
 * En la base queda solo una fila con el tipo y la fecha (data vacío). Las fotos
 * guardadas antes siguen en la base y se leen de ahí. Fuera de Cloudflare
 * (next dev / next start en local) no hay R2: se guardan en la base como antes.
 *
 * Claves: todo lo de una persona cuelga de u/<userId>/, así borrar la cuenta
 * borra todas sus fotos de una vez.
 */
type R2Object = { arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } };
type R2List = { objects: { key: string }[]; truncated: boolean; cursor?: string };
type R2Bucket = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string; limit?: number }): Promise<R2List>;
};

function photoBucket(): R2Bucket | null {
  try {
    return ((getCloudflareContext().env as unknown as Record<string, R2Bucket | undefined>).PHOTOS) ?? null;
  } catch {
    return null; // no estamos dentro del Worker
  }
}

export const userPrefix = (userId: string) => `u/${userId}/`;
export const avatarKey = (userId: string) => `${userPrefix(userId)}avatar`;
export const receiptsPrefix = (userId: string) => `${userPrefix(userId)}recibos/`;
export const receiptKey = (userId: string, transactionId: string) => `${receiptsPrefix(userId)}${transactionId}`;

/** Lo que va en la columna data de la fila: vacío si la foto quedó en R2. */
export const EMPTY_BYTES = new Uint8Array(0);

/**
 * Guarda la foto en R2. Devuelve true si quedó en R2, false si no hay R2
 * (en local), y entonces quien llama la guarda en la base.
 */
export async function putPhoto(key: string, data: Uint8Array, contentType: string): Promise<boolean> {
  const bucket = photoBucket();
  if (!bucket) return false;
  await bucket.put(key, data, { httpMetadata: { contentType } });
  return true;
}

export async function getPhoto(key: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const bucket = photoBucket();
  if (!bucket) return null;
  const obj = await bucket.get(key);
  return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
}

/** Borra una foto. Nunca hace fallar la acción que la llama. */
export async function deletePhoto(key: string): Promise<void> {
  const bucket = photoBucket();
  if (!bucket) return;
  await bucket.delete(key).catch(() => {});
}

/** Borra todo lo que cuelga de un prefijo (ej. todas las fotos de una persona). */
export async function deletePhotoPrefix(prefix: string): Promise<void> {
  const bucket = photoBucket();
  if (!bucket) return;
  try {
    let cursor: string | undefined;
    do {
      const page = await bucket.list({ prefix, cursor, limit: 1000 });
      const keys = page.objects.map((o) => o.key);
      if (keys.length) await bucket.delete(keys);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  } catch {
    // Mejor una foto huérfana que impedir borrar la cuenta.
  }
}

/** Bytes de una foto: los de la fila si es antigua (guardada en la base), si no los de R2. */
export async function photoBytes(rowData: Uint8Array, key: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (rowData.length > 0) return new Uint8Array(rowData);
  return getPhoto(key);
}
