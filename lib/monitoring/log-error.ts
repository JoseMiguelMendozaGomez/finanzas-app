import { prisma } from "@/lib/prisma/client";

/** Días que se guardan los errores (lo promete la Política de privacidad). */
export const ERROR_LOG_RETENTION_DAYS = 30;

type ErrorEntry = {
  source: "server" | "client";
  message: string;
  path?: string | null;
  digest?: string | null;
  stack?: string | null;
  userId?: string | null;
};

const cut = (v: string | null | undefined, max: number) => (v ? v.slice(0, max) : null);

/**
 * Guarda un error para verlo en /admin. Nunca lanza: si la base falla, solo queda en los
 * logs del Worker (console.error), que también se ven en el panel de Cloudflare.
 */
export async function logError(entry: ErrorEntry) {
  console.error(`[${entry.source}] ${entry.message}`, entry.path ?? "");
  try {
    await prisma.errorLog.create({
      data: {
        source: entry.source,
        message: cut(entry.message, 500) ?? "(sin mensaje)",
        path: cut(entry.path, 300),
        digest: cut(entry.digest, 100),
        stack: cut(entry.stack, 4000),
        userId: entry.userId ?? null,
      },
    });
    await purgeOldErrors();
  } catch (e) {
    console.error("No se pudo guardar el error en la base", e);
  }
}

/** Borra los errores más viejos que el plazo de conservación. */
export async function purgeOldErrors() {
  const limit = new Date(Date.now() - ERROR_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.errorLog.deleteMany({ where: { createdAt: { lt: limit } } });
}
