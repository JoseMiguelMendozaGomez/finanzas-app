import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { logError } from "@/lib/monitoring/log-error";
import { sendChargeNotices } from "@/features/billing/charge-notices";
import { sendTrialEndingNotices } from "@/features/billing/trial-ending-notices";

const DAY = 24 * 60 * 60 * 1000;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Corre una vez al día (cron del Worker en wrangler.jsonc, 13:00 UTC = 8:00 a. m. en Panamá).
 * Cubre "un día antes" y "el mismo día en la mañana" con una sola pasada matutina.
 */
export async function GET(req: NextRequest) {
  // Sin secreto configurado no se acepta nada (antes "Bearer undefined" pasaba).
  const secret = process.env.CRON_SECRET || process.env.AUTH_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrowUTC = new Date(todayUTC.getTime() + DAY);
  const afterTomorrowUTC = new Date(todayUTC.getTime() + 2 * DAY);

  // Por rango de día completo: algunas fechas se guardan a medianoche y otras a mediodía UTC.
  const dueReminders = await prisma.reminder.findMany({
    where: {
      status: "PENDING",
      // Solo a correos confirmados: nadie recibe recordatorios de una cuenta creada con su correo por otra persona.
      user: { emailVerified: { not: null } },
      AND: [
        {
          OR: [
            { notifyOffset: "SAME_DAY_MORNING", dueDate: { gte: todayUTC, lt: tomorrowUTC } },
            { notifyOffset: "DAY_BEFORE", dueDate: { gte: tomorrowUTC, lt: afterTomorrowUTC } },
          ],
        },
        // Sin aviso hoy (evita duplicados si el cron corre dos veces). Ojo: NOT con un campo
        // nulo descarta la fila en SQL, por eso se pide null explícito.
        { OR: [{ notifiedAt: null }, { notifiedAt: { lt: todayUTC } }] },
      ],
    },
    include: { user: { select: { email: true, name: true } } },
  });

  let sent = 0;
  let failed = 0;
  for (const reminder of dueReminders) {
    const dueDateLabel = reminder.dueDate.toLocaleDateString("es-PA", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    const when = reminder.notifyOffset === "DAY_BEFORE" ? "mañana" : "hoy";
    try {
      await sendEmail({
        to: reminder.user.email,
        subject: `Recordatorio: ${reminder.title}`,
        html: `
          <p>Hola${reminder.user.name ? ` ${escapeHtml(reminder.user.name)}` : ""},</p>
          <p>Te recordamos que ${when} vence: <strong>${escapeHtml(reminder.title)}</strong></p>
          <p>Fecha: ${dueDateLabel}.</p>
          ${reminder.description ? `<p>${escapeHtml(reminder.description)}</p>` : ""}
          <p>— Inverza</p>
        `,
      });
      await prisma.reminder.update({ where: { id: reminder.id }, data: { notifiedAt: now } });
      sent++;
    } catch (e) {
      // Un correo que falla no detiene los demás; queda en /admin.
      failed++;
      await logError({ source: "server", message: `Recordatorio no enviado: ${(e as Error).message}`, path: "cron/reminder-notifications" });
    }
  }

  // Aviso antes de cobrar el plan anual. Si falla, no afecta a los recordatorios.
  const charges = await sendChargeNotices(now).catch(async (e) => {
    await logError({ source: "server", message: `Avisos de cobro anual: ${(e as Error).message}`, path: "cron/reminder-notifications" });
    return { sent: 0, failed: 1 };
  });

  // Aviso antes de que termine la prueba gratis sin tarjeta. Tampoco afecta a lo demás.
  const trials = await sendTrialEndingNotices(now).catch(async (e) => {
    await logError({ source: "server", message: `Avisos de fin de prueba: ${(e as Error).message}`, path: "cron/reminder-notifications" });
    return { sent: 0, failed: 1 };
  });

  return NextResponse.json({
    checked: dueReminders.length,
    sent,
    failed,
    chargesSent: charges.sent,
    chargesFailed: charges.failed,
    trialEndingSent: trials.sent,
    trialEndingFailed: trials.failed,
  });
}
