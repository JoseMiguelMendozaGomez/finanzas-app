import { cache } from "react";
import { prisma } from "@/lib/prisma/client";

export const getProfile = cache(async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      createdAt: true,
      termsAcceptedAt: true,
      emailVerified: true,
      hashedPassword: true,
      pushPayments: true,
      pushBudgets: true,
      pushEvening: true,
      avatar: { select: { updatedAt: true } },
    },
  });
  if (!user) return null;
  // Solo se expone si tiene contraseña (quien entró con Google no tiene); el hash nunca sale de aquí.
  const { hashedPassword, ...rest } = user;
  return { ...rest, hasPassword: hashedPassword !== null };
});

export async function getAvatar(userId: string) {
  return prisma.userAvatar.findUnique({
    where: { userId },
    select: { data: true, mimeType: true },
  });
}

/** Lo que borraría "Borrar todos mis movimientos" (para mostrarlo antes de confirmar). */
export async function getTransactionResetSummary(userId: string) {
  // Una después de otra: son dos conteos rápidos y así no dependen de consultas en paralelo.
  const transactions = await prisma.transaction.count({ where: { userId } });
  const linkedReminders = await prisma.reminder.count({
    where: { userId, transactionId: { not: null } },
  });
  return { transactions, linkedReminders };
}
