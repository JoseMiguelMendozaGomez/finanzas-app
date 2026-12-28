"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { addPeriod } from "@/lib/utils/recurrence";
import { nextPaymentDate } from "@/features/wallets/balances";
import { createReminderSchema, updateReminderSchema } from "./schemas";

export type ActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

async function requireUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function createReminderAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = createReminderSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: formData.get("dueDate"),
    isRecurring: formData.get("isRecurring") === "on",
    recurrenceFrequency: formData.get("recurrenceFrequency") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  await prisma.reminder.create({
    data: {
      userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      dueDate: new Date(parsed.data.dueDate),
      isRecurring: parsed.data.isRecurring,
      recurrenceFrequency: parsed.data.isRecurring
        ? parsed.data.recurrenceFrequency
        : null,
    },
  });

  revalidatePath("/recordatorios");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateReminderAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = updateReminderSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: formData.get("dueDate"),
    isRecurring: formData.get("isRecurring") === "on",
    recurrenceFrequency: formData.get("recurrenceFrequency") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const result = await prisma.reminder.updateMany({
    where: { id: parsed.data.id, userId },
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      dueDate: new Date(parsed.data.dueDate),
      isRecurring: parsed.data.isRecurring,
      recurrenceFrequency: parsed.data.isRecurring
        ? parsed.data.recurrenceFrequency
        : null,
    },
  });

  if (result.count === 0) {
    return { message: "No se pudo actualizar este recordatorio." };
  }

  revalidatePath("/recordatorios");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function toggleReminderStatusAction(reminderId: string) {
  const userId = await requireUserId();
  if (!userId) return;
  if (await writeBlockedMessage(userId)) return;

  const reminder = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
  });
  if (!reminder) return;

  if (reminder.status === "PENDING") {
    if (reminder.isRecurring && reminder.recurrenceFrequency) {
      // Recurrente: marcar "pagado" avanza a la próxima fecha en vez de
      // archivarlo — un recordatorio es un aviso, no un comprobante, así
      // que no hace falta guardar historial de cada vez que se pagó.
      let nextDueDate = addPeriod(reminder.dueDate, reminder.recurrenceFrequency);
      // El de una tarjeta vuelve siempre a su día de pago (un 31 no se queda en 28 tras febrero).
      if (reminder.walletId) {
        const wallet = await prisma.wallet.findFirst({ where: { id: reminder.walletId, userId }, select: { paymentDay: true } });
        if (wallet?.paymentDay) {
          nextDueDate = nextPaymentDate(wallet.paymentDay, new Date(reminder.dueDate.getTime() + 86_400_000));
        }
      }
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { dueDate: nextDueDate, status: "PENDING" },
      });
    } else {
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { status: "PAID" },
      });
    }
  } else {
    await prisma.reminder.update({
      where: { id: reminder.id },
      data: { status: "PENDING" },
    });
  }

  revalidatePath("/recordatorios");
  revalidatePath("/dashboard");
}

export async function deleteReminderAction(reminderId: string) {
  const userId = await requireUserId();
  if (!userId) return;

  await prisma.reminder.deleteMany({ where: { id: reminderId, userId } });

  revalidatePath("/recordatorios");
  revalidatePath("/dashboard");
}
