import { cache } from "react";
import { prisma } from "@/lib/prisma/client";
import { Prisma } from "@/lib/generated/prisma/client";
import { generateEmailAlias } from "@/lib/capture/token";

export const CAPTURE_EMAIL_DOMAIN = "captura.inverza.dev";

/** Gastos por confirmar, el más reciente primero (máx. 200). */
export async function getPendingExpenses(userId: string) {
  const rows = await prisma.pendingExpense.findMany({
    where: { userId, status: "PENDING" },
    orderBy: { occurredAt: "desc" },
    take: 200,
    select: {
      id: true,
      amountCents: true,
      currency: true,
      merchant: true,
      cardLast4: true,
      occurredAt: true,
      source: true,
      sources: true,
      suggestedCategoryId: true,
    },
  });
  return rows.map((r) => ({ ...r, occurredAt: r.occurredAt.toISOString() }));
}

export type PendingItem = Awaited<ReturnType<typeof getPendingExpenses>>[number];

/** Cuántos hay por confirmar (para la insignia del menú y la tarjeta del inicio). */
export const countPendingExpenses = cache(async (userId: string) =>
  prisma.pendingExpense.count({ where: { userId, status: "PENDING" } })
);

/** La fila de captura del usuario; la crea (con su dirección de correo) si no existe. */
export async function ensureCaptureToken(userId: string) {
  const existing = await prisma.captureToken.findUnique({ where: { userId } });
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.captureToken.create({ data: { userId, emailAlias: generateEmailAlias() } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      // Otra pestaña la creó a la vez, o (casi imposible) la dirección ya existía: se reintenta.
      const again = await prisma.captureToken.findUnique({ where: { userId } });
      if (again) return again;
    }
  }
  throw new Error("No se pudo crear la dirección de captura");
}

/** Lo que muestra /conectar. Nunca la clave: solo su prefijo. */
export async function getCaptureSettings(userId: string) {
  const t = await ensureCaptureToken(userId);
  const code = await prisma.forwardingVerification.findFirst({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { code: true, createdAt: true },
  });
  return {
    email: `${t.emailAlias}@${CAPTURE_EMAIL_DOMAIN}`,
    hasKey: Boolean(t.tokenHash) && !t.revokedAt,
    prefix: t.tokenHash && !t.revokedAt ? t.prefix : null,
    revoked: Boolean(t.revokedAt),
    lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
    unparsedCount: t.unparsedCount,
    gmailCode: code ? { code: code.code, createdAt: code.createdAt.toISOString() } : null,
  };
}

export type CaptureSettings = Awaited<ReturnType<typeof getCaptureSettings>>;
