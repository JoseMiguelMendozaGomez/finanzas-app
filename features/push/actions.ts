"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";

export type PushPrefKind = "payments" | "budgets";

/** Preferencias de avisos: pagos (recordatorios y tarjetas) y presupuestos. */
export async function updatePushPrefAction(kind: PushPrefKind, enabled: boolean): Promise<{ ok: boolean }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || (kind !== "payments" && kind !== "budgets") || typeof enabled !== "boolean") return { ok: false };
  await prisma.user.update({
    where: { id: userId },
    data: kind === "payments" ? { pushPayments: enabled } : { pushBudgets: enabled },
  });
  revalidatePath("/perfil");
  return { ok: true };
}
