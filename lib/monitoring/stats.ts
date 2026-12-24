import { prisma } from "@/lib/prisma/client";
import { purgeOldErrors } from "@/lib/monitoring/log-error";

const HOUR = 60 * 60 * 1000;

/** Datos del panel /admin. */
export async function getAdminStats() {
  await purgeOldErrors();
  const now = Date.now();
  const since24h = new Date(now - 24 * HOUR);
  const since7d = new Date(now - 7 * 24 * HOUR);

  const dbStart = Date.now();
  let dbOk = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbOk = false;
  }
  const dbMs = Date.now() - dbStart;

  const [users, users24h, users7d, tx24h, errors24h, errors7d, recent, groups] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since24h } } }),
    prisma.user.count({ where: { createdAt: { gte: since7d } } }),
    prisma.transaction.count({ where: { createdAt: { gte: since24h } } }),
    prisma.errorLog.count({ where: { createdAt: { gte: since24h } } }),
    prisma.errorLog.count({ where: { createdAt: { gte: since7d } } }),
    prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.errorLog.groupBy({
      by: ["message"],
      where: { createdAt: { gte: since7d } },
      _count: { _all: true },
      _max: { createdAt: true },
      orderBy: { _count: { message: "desc" } },
      take: 10,
    }),
  ]);
  return { dbOk, dbMs, users, users24h, users7d, tx24h, errors24h, errors7d, recent, groups };
}
