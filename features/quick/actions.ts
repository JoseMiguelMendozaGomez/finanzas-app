"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";

/** "Deshacer" justo después de anotar: solo lo propio, recién creado, por su identificador. */
const UNDO_WINDOW_MS = 10 * 60 * 1000;

export async function undoQuickAddAction(clientId: string): Promise<{ ok: boolean }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || typeof clientId !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(clientId)) return { ok: false };
  const { count } = await prisma.transaction.deleteMany({
    where: { userId, clientId, createdAt: { gte: new Date(Date.now() - UNDO_WINDOW_MS) } },
  });
  for (const p of ["/dashboard", "/resumen", "/categorias", "/cuentas", "/anotar"]) revalidatePath(p);
  return { ok: count > 0 };
}
