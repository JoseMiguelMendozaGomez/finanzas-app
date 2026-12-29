import { cache } from "react";
import { prisma } from "@/lib/prisma/client";

/**
 * Una sola lectura de la cuenta por visita. La validación de la sesión (versión), el perfil del
 * layout y el acceso de la suscripción leían la misma fila por separado: tres idas y vueltas a la
 * base, la primera antes de las demás. Con cache(), dentro de una misma visita se comparte.
 * Fuera del render (acciones, rutas API) cada llamada vuelve a leer, como antes.
 */
export const getUserRow = cache(async function getUserRow(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      sessionVersion: true,
      name: true,
      email: true,
      createdAt: true,
      termsAcceptedAt: true,
      emailVerified: true,
      hashedPassword: true,
      pushPayments: true,
      pushBudgets: true,
      pushEvening: true,
      billingExempt: true,
      avatar: { select: { updatedAt: true } },
      subscription: { select: { status: true, trialEndsAt: true, currentPeriodEnd: true, cancelAt: true } },
    },
  });
});
