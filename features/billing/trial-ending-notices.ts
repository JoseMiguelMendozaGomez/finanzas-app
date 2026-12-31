import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { claimNotification } from "@/lib/push/log";
import { isAdminEmail } from "@/lib/monitoring/admin";
import { billingEnabled, freeTrialSince } from "@/lib/billing/config";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";
import { freeTrialEnd } from "@/lib/billing/rules";
import { TRIAL_ENDING_NOTICE_DAYS, trialEndingEmail, trialEndingSoon } from "@/lib/billing/trial-ending";

const DAY = 86_400_000;

/** Correos «tu prueba gratis termina pronto». Los llama el cron diario; uno por persona. */
export async function sendTrialEndingNotices(now: Date): Promise<{ sent: number; failed: number }> {
  if (!billingEnabled()) return { sent: 0, failed: 0 };
  const since = freeTrialSince();

  // Candidatos: sin suscripción, no exentos, y cuya prueba podría terminar en la ventana:
  // registrados hace entre 5 y 7 días, o (si se lanzó la prueba hace entre 5 y 7 días)
  // registrados antes del lanzamiento. La regla exacta la decide freeTrialEnd.
  const windowStart = new Date(now.getTime() - FREE_TRIAL_DAYS * DAY);
  const windowEnd = new Date(now.getTime() - (FREE_TRIAL_DAYS - TRIAL_ENDING_NOTICE_DAYS) * DAY);
  const sinceInWindow = since && since > windowStart && since <= windowEnd;
  const users = await prisma.user.findMany({
    where: {
      subscription: null,
      billingExempt: false,
      OR: [{ createdAt: { gt: windowStart, lte: windowEnd } }, ...(sinceInWindow ? [{ createdAt: { lt: since } }] : [])],
    },
    select: { id: true, email: true, createdAt: true, _count: { select: { transactions: true } } },
  });

  const base = process.env.AUTH_URL ?? "https://inverza.dev";
  let sent = 0;
  let failed = 0;
  for (const u of users) {
    if (isAdminEmail(u.email)) continue;
    const endsAt = freeTrialEnd(u.createdAt, FREE_TRIAL_DAYS, since);
    if (!trialEndingSoon(endsAt, now)) continue;
    const claim = { userId: u.id, kind: "trial-ending", refId: "free-trial", dayKey: endsAt.toISOString().slice(0, 10) };
    let claimed = false;
    try {
      claimed = await claimNotification(claim.userId, claim.kind, claim.refId, claim.dayKey);
      if (!claimed) continue; // ya se le avisó
      if (!(await sendEmail({ to: u.email, ...trialEndingEmail(endsAt, u._count.transactions, base) }))) {
        throw new Error("correo no aceptado");
      }
      sent++;
    } catch {
      failed++;
      if (claimed) await prisma.notificationLog.deleteMany({ where: claim }).catch(() => {});
    }
  }
  if (failed > 0) throw new Error(`${failed} sin enviar, ${sent} enviados`);
  return { sent, failed };
}
