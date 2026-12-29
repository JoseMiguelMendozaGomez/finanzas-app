import { cache } from "react";
import { prisma } from "@/lib/prisma/client";
import { getUserRow } from "@/lib/auth/current-user";

export const getProfile = cache(async function getProfile(userId: string) {
  const user = await getUserRow(userId);
  if (!user) return null;
  // Solo se expone si tiene contraseña (quien entró con Google no tiene); el hash nunca sale de aquí.
  const { name, email, createdAt, termsAcceptedAt, emailVerified, hashedPassword, pushPayments, pushBudgets, pushEvening, avatar } = user;
  return { name, email, createdAt, termsAcceptedAt, emailVerified, pushPayments, pushBudgets, pushEvening, avatar, hasPassword: hashedPassword !== null };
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
