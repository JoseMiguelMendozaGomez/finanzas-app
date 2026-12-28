// Repositorio de la captura sobre Prisma/Postgres (ver CaptureRepo en service.ts).
import { prisma } from "@/lib/prisma/client";
import type { CaptureRepo, CaptureTx, RateKind } from "./service";
import type { EmailCaptureRepo } from "./email-service";
import { suggestCategoryId } from "./suggest-category";

/** Suma 1 en la ventana de una hora (la reinicia si venció) y devuelve el total. Atómico. */
async function hitRate(tokenId: string, kind: RateKind, now: Date): Promise<number> {
  const rows =
    kind === "api"
      ? await prisma.$queryRaw<{ n: number }[]>`
          UPDATE "CaptureToken" SET
            "apiCount" = CASE WHEN "apiWindowStart" IS NULL OR "apiWindowStart" <= ${now}::timestamp - interval '1 hour' THEN 1 ELSE "apiCount" + 1 END,
            "apiWindowStart" = CASE WHEN "apiWindowStart" IS NULL OR "apiWindowStart" <= ${now}::timestamp - interval '1 hour' THEN ${now}::timestamp ELSE "apiWindowStart" END
          WHERE id = ${tokenId}
          RETURNING "apiCount" AS n`
      : await prisma.$queryRaw<{ n: number }[]>`
          UPDATE "CaptureToken" SET
            "emailCount" = CASE WHEN "emailWindowStart" IS NULL OR "emailWindowStart" <= ${now}::timestamp - interval '1 hour' THEN 1 ELSE "emailCount" + 1 END,
            "emailWindowStart" = CASE WHEN "emailWindowStart" IS NULL OR "emailWindowStart" <= ${now}::timestamp - interval '1 hour' THEN ${now}::timestamp ELSE "emailWindowStart" END
          WHERE id = ${tokenId}
          RETURNING "emailCount" AS n`;
  return Number(rows[0]?.n ?? Infinity);
}

async function suggestCategory(userId: string, merchant: string, merchantNorm: string) {
  const [rules, last] = await Promise.all([
    prisma.categoryRule.findMany({
      where: { userId },
      select: { id: true, keyword: true, categoryId: true, category: { select: { type: true } } },
    }),
    // Lo que eligió la última vez que confirmó este mismo comercio.
    prisma.pendingExpense.findFirst({
      where: { userId, merchantNorm, status: "CONFIRMED", transactionId: { not: null } },
      orderBy: { resolvedAt: "desc" },
      select: { transaction: { select: { categoryId: true, category: { select: { type: true } } } } },
    }),
  ]);
  const lastCategory = last?.transaction?.category.type === "EXPENSE" ? last.transaction.categoryId : null;
  return suggestCategoryId(
    merchant,
    rules.map((r) => ({ id: r.id, keyword: r.keyword, categoryId: r.categoryId, categoryType: r.category.type })),
    lastCategory
  );
}

export const prismaCaptureRepo: CaptureRepo = {
  findTokenByHash: (hash) =>
    prisma.captureToken.findUnique({
      where: { tokenHash: hash },
      select: { id: true, userId: true, tokenHash: true, revokedAt: true },
    }),
  hitRate,
  markUsed: async (tokenId, now) => {
    await prisma.captureToken.update({ where: { id: tokenId }, data: { lastUsedAt: now } });
  },
  suggestCategory,
  withUserLock: (userId, fn) =>
    prisma.$transaction(async (db) => {
      // Candado de Postgres que dura lo que la transacción: serializa las capturas de un usuario.
      await db.$queryRaw`SELECT 1 AS ok FROM pg_advisory_xact_lock(hashtext(${"capture:" + userId}))`;
      const tx: CaptureTx = {
        findRecent: (uid, amountCents, from, to) =>
          db.pendingExpense.findMany({
            where: { userId: uid, amountCents, occurredAt: { gte: from, lte: to }, status: { in: ["PENDING", "CONFIRMED"] } },
            select: { id: true, userId: true, amountCents: true, merchantNorm: true, fingerprint: true, occurredAt: true, status: true, sources: true },
          }),
        setSources: async (uid, id, sources) => {
          await db.pendingExpense.updateMany({ where: { id, userId: uid }, data: { sources } });
        },
        create: (data) => db.pendingExpense.create({ data, select: { id: true } }),
      };
      return fn(tx);
    }),
};

export const prismaEmailCaptureRepo: EmailCaptureRepo = {
  ...prismaCaptureRepo,
  findActiveByAlias: (alias) =>
    prisma.captureToken.findFirst({ where: { emailAlias: alias, revokedAt: null }, select: { id: true, userId: true } }),
  incrementUnparsed: async (tokenId) => {
    await prisma.captureToken.update({ where: { id: tokenId }, data: { unparsedCount: { increment: 1 } } });
  },
  saveForwardingCode: async (userId, code, expiresAt) => {
    // Solo el último código vale; los vencidos se van con él.
    await prisma.$transaction([
      prisma.forwardingVerification.deleteMany({ where: { userId } }),
      prisma.forwardingVerification.create({ data: { userId, code, expiresAt } }),
    ]);
  },
};
