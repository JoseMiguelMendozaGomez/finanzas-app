"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { checkBudgetAlerts } from "@/features/push/budget-alerts";
import { Prisma } from "@/lib/generated/prisma/client";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { isRealImage } from "@/lib/utils/image-bytes";
import {
  createTransactionSchema,
  updateTransactionSchema,
  editOccurrenceSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./schemas";
import { DEFAULT_CATEGORY_ICON } from "./default-categories";
import { deletePhoto, EMPTY_BYTES, putPhoto, receiptKey } from "@/lib/storage/photos";

export type ActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

type TxType = "INCOME" | "EXPENSE";

async function requireUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** La cuenta elegida, solo si es del usuario; si no, sin cuenta. */
/** La categoría tiene que ser del usuario y del mismo tipo (ingreso/gasto); si no, null. */
async function ownedCategoryId(userId: string, categoryId: string, type: TxType) {
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId, type }, select: { id: true } });
  return category?.id ?? null;
}

async function ownedWalletId(userId: string, walletId: string | undefined) {
  if (!walletId) return null;
  const wallet = await prisma.wallet.findFirst({ where: { id: walletId, userId }, select: { id: true } });
  return wallet?.id ?? null;
}

const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_RECEIPT_BYTES = 800 * 1024; // el navegador la reduce antes a ~200 KB

/** Guarda la foto del recibo si el formulario trae una. Devuelve un error legible o null. */
async function saveReceiptFromForm(userId: string, transactionId: string, formData: FormData): Promise<string | null> {
  const file = formData.get("receipt");
  if (!(file instanceof File) || file.size === 0) return null;
  if (!RECEIPT_TYPES.includes(file.type)) return "la foto debe ser JPG, PNG o WebP.";
  if (file.size > MAX_RECEIPT_BYTES) return "la foto es demasiado grande.";
  const data = Buffer.from(await file.arrayBuffer());
  if (!isRealImage(data, file.type)) return "ese archivo no parece una foto.";
  // En R2 si estamos en Cloudflare; en la fila queda solo el tipo y la fecha.
  const inR2 = await putPhoto(receiptKey(userId, transactionId), data, file.type);
  const rowData = inR2 ? EMPTY_BYTES : data;
  await prisma.receipt.upsert({
    where: { transactionId },
    create: { transactionId, data: rowData, mimeType: file.type },
    update: { data: rowData, mimeType: file.type },
  });
  return null;
}

// ─── Transacciones ─────────────────────────────────────────────────────────

export async function createTransactionAction(
  type: TxType,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = createTransactionSchema.safeParse({
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    notes: formData.get("notes") ?? "",
    walletId: formData.get("walletId") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    newCategoryName: formData.get("newCategoryName") || undefined,
    newCategoryIcon: formData.get("newCategoryIcon") || undefined,
    isRecurring: formData.get("isRecurring") === "on",
    recurrenceFrequency: formData.get("recurrenceFrequency") || undefined,
    notifyReminder: formData.get("notifyReminder") === "on",
    notifyOffset: formData.get("notifyOffset") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;

  // Lo anotado sin red trae un identificador del teléfono. Si ya llegó antes
  // (se reintentó al volver la señal, o desde otra pestaña), no se repite.
  const rawClientId = formData.get("clientId");
  const clientId = typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId) ? rawClientId : null;
  if (clientId) {
    const already = await prisma.transaction.findUnique({
      where: { userId_clientId: { userId, clientId } },
      select: { id: true },
    });
    if (already) return {};
  }

  const walletId = await ownedWalletId(userId, data.walletId);
  let categoryId = data.categoryId ? await ownedCategoryId(userId, data.categoryId, type) : undefined;
  if (data.categoryId && !categoryId) {
    return { errors: { categoryId: ["Selecciona o crea una categoría"] } };
  }

  if (!categoryId && data.newCategoryName) {
    const category = await prisma.category.upsert({
      where: {
        userId_name_type: { userId, name: data.newCategoryName, type },
      },
      update: {},
      create: {
        userId,
        name: data.newCategoryName,
        type,
        icon: data.newCategoryIcon ?? DEFAULT_CATEGORY_ICON,
      },
    });
    categoryId = category.id;
  }

  if (!categoryId) {
    return { errors: { categoryId: ["Selecciona o crea una categoría"] } };
  }

  let transaction;
  try {
    transaction = await prisma.transaction.create({
      data: {
        type,
        amount: data.amount,
        date: new Date(data.date),
        description: data.description || null,
        notes: data.notes || null,
        walletId,
        isRecurring: data.isRecurring,
        recurrenceFrequency: data.isRecurring
          ? data.recurrenceFrequency
          : null,
        userId,
        categoryId,
        clientId,
      },
      include: { category: true },
    });
  } catch (error) {
    // Dos envíos del mismo pendiente al mismo tiempo: el segundo choca con el
    // índice único y se da por guardado.
    if (clientId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return {};
    throw error;
  }

  const receiptError = await saveReceiptFromForm(userId, transaction.id, formData);

  if (type === "EXPENSE" && data.notifyReminder && data.notifyOffset) {
    await prisma.reminder.create({
      data: {
        userId,
        transactionId: transaction.id,
        title: `Gasto: ${transaction.category.name}`,
        dueDate: transaction.date,
        isRecurring: transaction.isRecurring,
        recurrenceFrequency: transaction.recurrenceFrequency,
        notifyOffset: data.notifyOffset,
      },
    });
    revalidatePath("/recordatorios");
  }

  // Aviso push si un presupuesto pasó el 80% o el 100% (después de responder: no demora el guardado).
  if (type === "EXPENSE") after(() => checkBudgetAlerts(userId));

  revalidatePath("/dashboard");
  revalidatePath("/resumen");
  revalidatePath("/categorias");
  revalidatePath("/cuentas");
  // El movimiento ya quedó guardado; solo se avisa si la foto no se pudo subir.
  return receiptError ? { message: `Se guardó, pero sin la foto: ${receiptError}` } : {};
}

export async function updateTransactionAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = updateTransactionSchema.safeParse({
    id: formData.get("id"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    notes: formData.get("notes") ?? "",
    walletId: formData.get("walletId") || undefined,
    categoryId: formData.get("categoryId"),
    isRecurring: formData.get("isRecurring") === "on",
    recurrenceFrequency: formData.get("recurrenceFrequency") || undefined,
    notifyReminder: formData.get("notifyReminder") === "on",
    notifyOffset: formData.get("notifyOffset") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;

  const existing = await prisma.transaction.findFirst({
    where: { id: data.id, userId },
    include: { category: true },
  });
  if (!existing) {
    return { message: "No se pudo actualizar esta transacción." };
  }
  // Si se editó en otra pestaña o dispositivo mientras este formulario estaba
  // abierto, no se pisa ese cambio sin que la persona lo vea.
  const version = Number(formData.get("version"));
  if (version && existing.updatedAt.getTime() !== version) {
    return { message: "Este movimiento cambió en otra pestaña; recarga para ver el cambio." };
  }
  if (!(await ownedCategoryId(userId, data.categoryId, existing.type))) {
    return { errors: { categoryId: ["Selecciona una categoría válida"] } };
  }

  const newDate = new Date(data.date);

  await prisma.transaction.update({
    where: { id: existing.id },
    data: {
      amount: data.amount,
      date: newDate,
      description: data.description || null,
      notes: data.notes || null,
      walletId: await ownedWalletId(userId, data.walletId),
      categoryId: data.categoryId,
      isRecurring: data.isRecurring,
      recurrenceFrequency: data.isRecurring
        ? data.recurrenceFrequency
        : null,
    },
  });

  // Mantiene sincronizado el recordatorio de "avisarme" — ver createTransactionAction.
  if (existing.type === "EXPENSE") {
    const linkedReminder = await prisma.reminder.findFirst({
      where: { transactionId: existing.id, userId },
    });

    if (data.notifyReminder && data.notifyOffset) {
      const category =
        data.categoryId === existing.categoryId
          ? existing.category
          : await prisma.category.findUnique({ where: { id: data.categoryId } });

      if (linkedReminder) {
        await prisma.reminder.update({
          where: { id: linkedReminder.id },
          data: {
            title: `Gasto: ${category?.name ?? existing.category.name}`,
            dueDate: newDate,
            isRecurring: data.isRecurring,
            recurrenceFrequency: data.isRecurring
              ? data.recurrenceFrequency
              : null,
            notifyOffset: data.notifyOffset,
          },
        });
      } else {
        await prisma.reminder.create({
          data: {
            userId,
            transactionId: existing.id,
            title: `Gasto: ${category?.name ?? existing.category.name}`,
            dueDate: newDate,
            isRecurring: data.isRecurring,
            recurrenceFrequency: data.isRecurring
              ? data.recurrenceFrequency
              : null,
            notifyOffset: data.notifyOffset,
          },
        });
      }
    } else if (linkedReminder) {
      await prisma.reminder.delete({ where: { id: linkedReminder.id } });
    }
    revalidatePath("/recordatorios");
  }

  if (formData.get("removeReceipt") === "on") {
    await prisma.receipt.deleteMany({ where: { transactionId: existing.id } });
    await deletePhoto(receiptKey(userId, existing.id));
  } else {
    const receiptError = await saveReceiptFromForm(userId, existing.id, formData);
    if (receiptError) return { message: receiptError };
  }

  revalidatePath("/dashboard");
  revalidatePath("/resumen");
  revalidatePath("/categorias");
  revalidatePath("/cuentas");
  return { success: true };
}

/**
 * Edita el monto de una única ocurrencia dentro de una transacción
 * recurrente (ej: el super de este mes salió más caro de lo normal) sin
 * tocar el monto "plantilla" que se usa para proyectar los demás meses.
 *
 * Marca esa fecha como excluida de la proyección y crea una transacción
 * real independiente (no recurrente) para ese día con el monto nuevo.
 * Si la transacción no es recurrente, simplemente actualiza su monto.
 */
export async function editOccurrenceAmountAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = editOccurrenceSchema.safeParse({
    transactionId: formData.get("transactionId"),
    occurrenceDate: formData.get("occurrenceDate"),
    amount: formData.get("amount"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const transaction = await prisma.transaction.findFirst({
    where: { id: parsed.data.transactionId, userId },
  });
  if (!transaction) {
    return { message: "Transacción no encontrada." };
  }

  const occurrenceDate = new Date(parsed.data.occurrenceDate);

  if (!transaction.isRecurring) {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { amount: parsed.data.amount },
    });
  } else {
    await prisma.$transaction([
      prisma.transaction.update({
        where: { id: transaction.id },
        data: { excludedDates: { push: occurrenceDate } },
      }),
      prisma.transaction.create({
        data: {
          userId,
          type: transaction.type,
          amount: parsed.data.amount,
          date: occurrenceDate,
          description: transaction.description,
          notes: transaction.notes,
          walletId: transaction.walletId,
          categoryId: transaction.categoryId,
          isRecurring: false,
        },
      }),
    ]);
  }

  revalidatePath("/resumen");
  revalidatePath("/dashboard");
  revalidatePath("/reportes");
  return { success: true };
}

/**
 * Borrar desde el calendario. Un movimiento recurrente se puede quitar solo de
 * ese día (se agrega a excludedDates, igual que al editar un día) o completo.
 */
export async function deleteOccurrenceAction(
  transactionId: string,
  occurrenceDate: string,
  scope: "day" | "all"
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  if (typeof transactionId !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    return { message: "No se pudo borrar." };
  }

  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
    select: { id: true, isRecurring: true },
  });
  if (!transaction) return { message: "Ese movimiento ya no existe." };

  if (transaction.isRecurring && scope === "day") {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { excludedDates: { push: new Date(occurrenceDate) } },
    });
  } else {
    await prisma.transaction.deleteMany({ where: { id: transaction.id, userId } });
    await deletePhoto(receiptKey(userId, transaction.id));
  }

  revalidatePath("/dashboard");
  revalidatePath("/resumen");
  revalidatePath("/categorias");
  revalidatePath("/cuentas");
  return { success: true };
}

export async function deleteTransactionAction(transactionId: string) {
  const userId = await requireUserId();
  if (!userId) return;

  const { count } = await prisma.transaction.deleteMany({
    where: { id: transactionId, userId },
  });
  if (count) await deletePhoto(receiptKey(userId, transactionId));

  revalidatePath("/dashboard");
  revalidatePath("/resumen");
  revalidatePath("/categorias");
}

// ─── Categorías ─────────────────────────────────────────────────────────────

export async function createCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = createCategorySchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    icon: formData.get("icon") || undefined,
    color: formData.get("color") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;

  try {
    await prisma.category.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
        icon: data.icon ?? DEFAULT_CATEGORY_ICON,
        color: data.color || null,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { errors: { name: ["Ya existe una categoría con ese nombre"] } };
    }
    throw error;
  }

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = updateCategorySchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    icon: formData.get("icon"),
    color: formData.get("color") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;

  try {
    const result = await prisma.category.updateMany({
      where: { id: data.id, userId },
      data: { name: data.name, icon: data.icon, color: data.color || null },
    });
    if (result.count === 0) {
      return { message: "No se pudo actualizar esta categoría." };
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { errors: { name: ["Ya existe una categoría con ese nombre"] } };
    }
    throw error;
  }

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<{ message?: string }> {
  const userId = await requireUserId();
  if (!userId) return { message: "Tu sesión expiró." };

  try {
    await prisma.category.deleteMany({ where: { id: categoryId, userId } });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return {
        message:
          "No se puede eliminar: hay transacciones usando esta categoría.",
      };
    }
    throw error;
  }

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return {};
}

/**
 * Reclasifica una categoría (gasto <-> ingreso) — para corregir una
 * categoría creada con el tipo equivocado. Si ya tiene transacciones
 * asociadas, también se les cambia el tipo a todas para que sigan siendo
 * consistentes con su categoría (una categoría de gasto no puede tener
 * transacciones de ingreso colgando).
 */
export async function changeCategoryTypeAction(
  categoryId: string
): Promise<{ message?: string }> {
  const userId = await requireUserId();
  if (!userId) return { message: "Tu sesión expiró." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });
  if (!category) return { message: "Categoría no encontrada." };

  const newType = category.type === "INCOME" ? "EXPENSE" : "INCOME";

  try {
    await prisma.$transaction([
      prisma.category.update({
        where: { id: categoryId },
        data: { type: newType },
      }),
      prisma.transaction.updateMany({
        where: { categoryId, userId },
        data: { type: newType },
      }),
      // Un ingreso no lleva presupuesto: si deja de ser gasto, se quita.
      prisma.budget.deleteMany({ where: { categoryId, userId } }),
    ]);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        message: `Ya existe una categoría de ${
          newType === "INCOME" ? "ingresos" : "gastos"
        } con ese nombre.`,
      };
    }
    throw error;
  }

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  revalidatePath("/resumen");
  revalidatePath("/reportes");
  return {};
}
