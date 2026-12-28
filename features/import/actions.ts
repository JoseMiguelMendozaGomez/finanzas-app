"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { isRealDate } from "@/lib/validation";
import { NEW_CATEGORY_PREFIX, suggestedCategory } from "@/features/import/suggested";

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
        /** Id de una categoría propia, o "new:<Nombre>" de una sugerida (features/import/suggested.ts). */
        categoryId: z.string().min(1).max(100),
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
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { ok: false, message: blocked };

  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { walletId } = parsed.data;
  let rows = parsed.data.rows;

  // Sugeridas que aún no existen: se crean solo las que se usan (y solo nombres de la lista).
  const wanted = new Map<string, { type: "INCOME" | "EXPENSE"; name: string }>();
  for (const r of rows) {
    if (!r.categoryId.startsWith(NEW_CATEGORY_PREFIX)) continue;
    const name = r.categoryId.slice(NEW_CATEGORY_PREFIX.length);
    if (!suggestedCategory(r.type, name)) {
      return { ok: false, message: "Revisa las categorías: cada movimiento necesita una categoría de su tipo." };
    }
    wanted.set(`${r.type}|${name}`, { type: r.type, name });
  }
  if (wanted.size) {
    const created = new Map<string, string>();
    for (const [key, { type, name }] of wanted) {
      const def = suggestedCategory(type, name)!;
      const category = await prisma.category.upsert({
        where: { userId_name_type: { userId, name, type } },
        update: {},
        create: { userId, name, type, icon: def.icon, color: def.color },
        select: { id: true },
      });
      created.set(key, category.id);
    }
    rows = rows.map((r) =>
      r.categoryId.startsWith(NEW_CATEGORY_PREFIX)
        ? { ...r, categoryId: created.get(`${r.type}|${r.categoryId.slice(NEW_CATEGORY_PREFIX.length)}`)! }
        : r
    );
  }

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
