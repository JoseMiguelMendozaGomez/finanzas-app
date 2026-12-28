import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { safeEqual } from "@/lib/security/safe-equal";
import { claimNotification, cleanupNotificationLog } from "@/lib/push/log";
import { pushConfigured, sendToUser } from "@/lib/push/send";
import { logError } from "@/lib/monitoring/log-error";
import { cleanupCaptures } from "@/lib/capture/cleanup";
import {
  dayKey,
  deliverOnce,
  inEveningWindow,
  inSendWindow,
  localToday,
  selectEveningAlert,
  selectPaymentAlerts,
} from "@/features/push/schedule";

/** Topes por corrida: el cron es cada hora y el resto queda para... nadie (ver nota abajo). */
const MAX_USERS = 2000;
const MAX_SENDS = 3000;
const DAY = 86_400_000;

/**
 * Avisos de pago (recordatorios y tarjetas) a las 9 y el de la noche ("¿Gastaste algo hoy?")
 * a las 20, hora local. Lo llama el cron del Worker cada hora en punto (custom-worker.ts).
 * Si se pasa de los topes, lo que falte ese día se pierde (se anota en /admin): con los
 * usuarios de hoy queda muy lejos.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret || !(await safeEqual(given, `Bearer ${secret}`))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  // Limpieza de la captura automática: corre aunque los avisos push no estén configurados.
  await cleanupCaptures().catch(() => {});
  if (!pushConfigured()) return NextResponse.json({ skipped: "sin claves" });

  const now = new Date();
  const users = await prisma.user.findMany({
    where: { pushPayments: true, pushSubscriptions: { some: {} } },
    select: { id: true, timeZone: true },
    orderBy: { id: "asc" },
    take: MAX_USERS,
  });
  const due = users.filter((u) => inSendWindow(now, u.timeZone));

  let sent = 0;
  let processed = 0;
  let capped = users.length === MAX_USERS;
  for (const u of due) {
    if (sent >= MAX_SENDS) {
      capped = true;
      break;
    }
    processed++;
    try {
      const today = localToday(now, u.timeZone);
      const from = new Date(Date.UTC(today.year, today.month, today.day));
      const reminders = await prisma.reminder.findMany({
        where: { userId: u.id, status: "PENDING", walletId: null, dueDate: { gte: from, lt: new Date(from.getTime() + 2 * DAY) } },
        select: { id: true, title: true, dueDate: true, status: true, walletId: true },
      });
      const cards = await prisma.wallet.findMany({
        where: { userId: u.id, kind: "CREDIT_CARD", archived: false, paymentDay: { not: null } },
        select: { id: true, name: true, paymentDay: true, reminders: { select: { dueDate: true }, take: 1 } },
      });
      const alerts = selectPaymentAlerts(
        today,
        reminders,
        cards.map((c) => ({ id: c.id, name: c.name, paymentDay: c.paymentDay!, reminderDueDate: c.reminders[0]?.dueDate ?? null }))
      );
      sent += await deliverOnce(
        alerts,
        dayKey(today),
        (kind, refId, key) => claimNotification(u.id, kind, refId, key),
        async (payload) => (await sendToUser(u.id, payload, "payments")).sent
      );
    } catch (e) {
      // Una persona que falla no detiene a las demás.
      await logError({ source: "server", message: `Avisos push: ${e instanceof Error ? e.message : String(e)}`, path: "cron/push", userId: u.id });
    }
  }

  // Aviso de la noche: solo a quien no anotó ningún gasto con fecha de hoy.
  const eveningUsers = await prisma.user.findMany({
    where: { pushEvening: true, pushSubscriptions: { some: {} } },
    select: { id: true, timeZone: true },
    orderBy: { id: "asc" },
    take: MAX_USERS,
  });
  const eveningDue = eveningUsers.filter((u) => inEveningWindow(now, u.timeZone));
  let eveningSent = 0;
  capped ||= eveningUsers.length === MAX_USERS;
  for (const u of eveningDue) {
    if (sent + eveningSent >= MAX_SENDS) {
      capped = true;
      break;
    }
    processed++;
    try {
      const today = localToday(now, u.timeZone);
      const from = new Date(Date.UTC(today.year, today.month, today.day));
      const expensesToday = await prisma.transaction.count({
        where: { userId: u.id, type: "EXPENSE", date: { gte: from, lt: new Date(from.getTime() + DAY) } },
      });
      eveningSent += await deliverOnce(
        selectEveningAlert(expensesToday),
        dayKey(today),
        (kind, refId, key) => claimNotification(u.id, kind, refId, key),
        async (payload) => (await sendToUser(u.id, payload, "evening")).sent
      );
    } catch (e) {
      await logError({ source: "server", message: `Aviso de la noche: ${e instanceof Error ? e.message : String(e)}`, path: "cron/push", userId: u.id });
    }
  }

  if (capped) {
    await logError({ source: "server", message: `Avisos push: se llegó al tope por corrida (${processed} personas, ${sent + eveningSent} avisos)`, path: "cron/push" });
  }
  await cleanupNotificationLog(now).catch(() => {});
  return NextResponse.json({ inWindow: due.length, eveningInWindow: eveningDue.length, processed, sent, eveningSent, capped });
}
