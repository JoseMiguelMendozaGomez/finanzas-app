import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { claimNotification } from "@/lib/push/log";
import { annualPriceIds, billingEnabled } from "@/lib/billing/config";
import { RENEWAL_NOTICE_DAYS, chargeNoticeEmail, chargeNoticeFor } from "@/lib/billing/charge-notice";

/** Correos «se va a cobrar tu plan anual». Los llama el cron diario; uno por cobro. */
export async function sendChargeNotices(now: Date): Promise<{ sent: number; failed: number }> {
  const priceIds = annualPriceIds();
  if (!billingEnabled() || priceIds.length === 0) return { sent: 0, failed: 0 };

  const range = { gt: now, lte: new Date(now.getTime() + RENEWAL_NOTICE_DAYS * 86_400_000) };
  const subs = await prisma.subscription.findMany({
    where: {
      priceId: { in: priceIds },
      cancelAt: null,
      OR: [
        { status: "trialing", trialEndsAt: range },
        { status: "active", currentPeriodEnd: range },
      ],
    },
    select: {
      userId: true,
      paddleSubscriptionId: true,
      status: true,
      trialEndsAt: true,
      currentPeriodEnd: true,
      cancelAt: true,
      user: { select: { email: true } },
    },
  });

  const base = process.env.AUTH_URL ?? "https://inverza.dev";
  let sent = 0;
  let failed = 0;
  for (const s of subs) {
    const notice = chargeNoticeFor(s, now);
    if (!notice) continue;
    const claim = { userId: s.userId, kind: notice.kind, refId: s.paddleSubscriptionId, dayKey: notice.chargeAt.toISOString().slice(0, 10) };
    let claimed = false;
    try {
      claimed = await claimNotification(claim.userId, claim.kind, claim.refId, claim.dayKey);
      if (!claimed) continue; // ya se le avisó de este cobro
      if (!(await sendEmail({ to: s.user.email, ...chargeNoticeEmail(notice, base) }))) throw new Error("correo no aceptado");
      sent++;
    } catch {
      failed++;
      // Se suelta la marca para que la corrida de mañana lo intente otra vez.
      if (claimed) await prisma.notificationLog.deleteMany({ where: claim }).catch(() => {});
    }
  }
  if (failed > 0) throw new Error(`${failed} sin enviar, ${sent} enviados`);
  return { sent, failed };
}
