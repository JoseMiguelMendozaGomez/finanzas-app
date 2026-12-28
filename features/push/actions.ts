"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";

export type PushPrefKind = "payments" | "budgets" | "evening";

const FIELD = { payments: "pushPayments", budgets: "pushBudgets", evening: "pushEvening" } as const;

/** Preferencias de avisos: pagos (recordatorios y tarjetas), presupuestos y el de la noche. */
export async function updatePushPrefAction(kind: PushPrefKind, enabled: boolean): Promise<{ ok: boolean }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !Object.hasOwn(FIELD, kind) || typeof enabled !== "boolean") return { ok: false };
  await prisma.user.update({
    where: { id: userId },
    data: { [FIELD[kind]]: enabled },
  });
  revalidatePath("/perfil");
  return { ok: true };
}
