"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { isRealDate } from "@/lib/validation";

const MAX_ROWS = 1000;

const importSchema = z.object({
  walletId: z.string().optional(),
  rows: z
    .array(
      z.object({
        date: z.string().refine(isRealDate, "Hay una fecha que no existe en el archivo"),
        description: z.string().trim().max(200),
        amount: z.number().positive().max(9_999_999_999),
        type: z.enum(["INCOME", "EXPENSE"]),
        categoryId: z.string().min(1),
      })
    )
    .min(1, "No hay movimientos para importar")
    .max(MAX_ROWS, `Máximo ${MAX_ROWS} movimientos por archivo`),
});

export type ImportResult = { ok: true; count: number } | { ok: false; message: string };

/** Guarda los movimientos revisados en la vista previa del archivo del banco. */
export async function importTransactionsAction(input: unknown): Promise<ImportResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, message: "Tu sesión expiró. Inicia sesión de nuevo." };

  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { rows, walletId } = parsed.data;

  // Solo categorías y cuenta del usuario, y del tipo correcto.
  const categories = await prisma.category.findMany({
    where: { userId, id: { in: [...new Set(rows.map((r) => r.categoryId))] } },
    select: { id: true, type: true },
  });
  const typeOf = new Map(categories.map((c) => [c.id, c.type]));
  if (rows.some((r) => typeOf.get(r.categoryId) !== r.type)) {
    return { ok: false, message: "Revisa las categorías: cada movimiento necesita una categoría de su tipo." };
  }
  let wallet: string | null = null;
  if (walletId) {
    const w = await prisma.wallet.findFirst({ where: { id: walletId, userId }, select: { id: true } });
    if (!w) return { ok: false, message: "No encontramos esa cuenta." };
    wallet = w.id;
  }

  const { count } = await prisma.transaction.createMany({
    data: rows.map((r) => ({
      userId,
      walletId: wallet,
      type: r.type,
      amount: r.amount,
      date: new Date(r.date),
      description: r.description || null,
      categoryId: r.categoryId,
    })),
  });

  for (const p of ["/dashboard", "/importar", "/resumen", "/reportes", "/categorias", "/cuentas"]) revalidatePath(p);
  return { ok: true, count };
}
