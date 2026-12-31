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
  const signupsByDay = await getSignupsByDay();
  return { active7, active30, signups30, activated30, sources, feedback, retention, signupsByDay };
}

export interface SignupDay {
  /** Día en hora de Panamá, AAAA-MM-DD. */
  day: string;
  total: number;
  /** Cuántos de ese día anotaron al menos un movimiento. */
  activated: number;
  /** Origen (?ref=) → registros; "directo" sin enlace. */
  sources: { source: string; count: number }[];
}

/** Registros de los últimos 14 días por día y origen (solo conteos, ningún dato personal). */
async function getSignupsByDay(): Promise<SignupDay[]> {
  const rows = await prisma.$queryRaw<{ day: string; source: string; n: number; activated: number }[]>`
    SELECT to_char((u."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Panama', 'YYYY-MM-DD') AS day,
           COALESCE(u."signupSource", 'directo') AS source,
           COUNT(*)::int AS n,
           COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "Transaction" t WHERE t."userId" = u.id))::int AS activated
    FROM "User" u
    WHERE u."createdAt" >= now() - interval '14 days'
    GROUP BY 1, 2
    ORDER BY 1 DESC, 3 DESC`;
  const byDay = new Map<string, SignupDay>();
  for (const r of rows) {
    const entry = byDay.get(r.day) ?? { day: r.day, total: 0, activated: 0, sources: [] };
    entry.total += r.n;
    entry.activated += r.activated;
    entry.sources.push({ source: r.source, count: r.n });
    byDay.set(r.day, entry);
  }
  return [...byDay.values()];
}
