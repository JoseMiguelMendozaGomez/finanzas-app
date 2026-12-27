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
  const product = await getProductStats(now);
  return { dbOk, dbMs, users, users24h, users7d, tx24h, errors24h, errors7d, recent, groups, ...product };
}

/** Uso real: activos, activación, retención, origen de los registros y comentarios. */
async function getProductStats(now: number) {
  const DAY = 24 * HOUR;
  const since7d = new Date(now - 7 * DAY);
  const since30d = new Date(now - 30 * DAY);
  const [active7, active30, signups30, activated30, sources, feedback, retentionRows] = await Promise.all([
    prisma.transaction.groupBy({ by: ["userId"], where: { createdAt: { gte: since7d } } }).then((r) => r.length),
    prisma.transaction.groupBy({ by: ["userId"], where: { createdAt: { gte: since30d } } }).then((r) => r.length),
    prisma.user.count({ where: { createdAt: { gte: since30d } } }),
    prisma.user.count({ where: { createdAt: { gte: since30d }, transactions: { some: {} } } }),
    prisma.user.groupBy({
      by: ["signupSource"],
      where: { createdAt: { gte: since30d } },
      _count: { _all: true },
      orderBy: { _count: { signupSource: "desc" } },
    }),
    prisma.feedback.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    // Retención: de quienes se registraron hace 14–60 días, cuántos anotaron algo 7 días o más después.
    prisma.$queryRaw<{ total: number; returned: number }[]>`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM "Transaction" t
               WHERE t."userId" = u.id AND t."createdAt" >= u."createdAt" + interval '7 days'
             ))::int AS returned
      FROM "User" u
      WHERE u."createdAt" < now() - interval '14 days' AND u."createdAt" >= now() - interval '60 days'`,
  ]);
  const retention = retentionRows[0] ?? { total: 0, returned: 0 };
  return { active7, active30, signups30, activated30, sources, feedback, retention };
}
