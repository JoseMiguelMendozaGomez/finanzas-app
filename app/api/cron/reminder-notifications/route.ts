import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";

/**
 * Corre una vez al día (ver vercel.json) — cubre tanto "un día antes" como
 * "el mismo día en la mañana" con una sola pasada matutina: el aviso de
 * "día antes" simplemente se manda la mañana anterior en vez de la noche
 * anterior. Evita depender de crons más frecuentes (el plan Hobby de Vercel
 * limita a 1 ejecución diaria por cron).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const now = new Date();
  const todayUTC = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const tomorrowUTC = new Date(todayUTC);
  tomorrowUTC.setUTCDate(todayUTC.getUTCDate() + 1);

  const dueReminders = await prisma.reminder.findMany({
    where: {
      status: "PENDING",
      OR: [
        { notifyOffset: "SAME_DAY_MORNING", dueDate: todayUTC },
        { notifyOffset: "DAY_BEFORE", dueDate: tomorrowUTC },
      ],
    },
    include: { user: { select: { email: true, name: true } } },
  });

  let sent = 0;
  for (const reminder of dueReminders) {
    // Ya se avisó hoy — evita duplicados si el cron corre más de una vez el mismo día.
    if (
      reminder.notifiedAt &&
      reminder.notifiedAt.getUTCFullYear() === todayUTC.getUTCFullYear() &&
      reminder.notifiedAt.getUTCMonth() === todayUTC.getUTCMonth() &&
      reminder.notifiedAt.getUTCDate() === todayUTC.getUTCDate()
    ) {
      continue;
    }

    const dueDateLabel = reminder.dueDate.toLocaleDateString("es-PA", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

    await sendEmail({
      to: reminder.user.email,
      subject: `Recordatorio: ${reminder.title}`,
      html: `
        <p>Hola${reminder.user.name ? ` ${reminder.user.name}` : ""},</p>
        <p>Te escribimos para recordarte: <strong>${reminder.title}</strong></p>
        <p>Vence el ${dueDateLabel}.</p>
        ${reminder.description ? `<p>${reminder.description}</p>` : ""}
        <p>— Inverza</p>
      `,
    });

    await prisma.reminder.update({
      where: { id: reminder.id },
      data: { notifiedAt: now },
    });
    sent++;
  }

  return NextResponse.json({ checked: dueReminders.length, sent });
}
