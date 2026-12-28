"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/lib/generated/prisma/client";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { walletSchema, transferSchema } from "./schemas";
import { nextPaymentDate } from "./balances";
import { getUserNow } from "@/lib/utils/user-time";

export type WalletActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

async function requireUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

function revalidateAll() {
  revalidatePath("/cuentas");
  revalidatePath("/dashboard");
  revalidatePath("/recordatorios");
}

/**
 * Recordatorio mensual "Pagar tarjeta X" en el día de pago. Se crea, se mueve o
 * se borra según la tarjeta tenga día de pago (y siga activa).
 */
async function syncCardReminder(userId: string, walletId: string) {
  const wallet = await prisma.wallet.findFirst({ where: { id: walletId, userId } });
  const existing = await prisma.reminder.findFirst({ where: { walletId, userId } });
  const wants = wallet && wallet.kind === "CREDIT_CARD" && wallet.paymentDay && !wallet.archived;

  if (!wants) {
    if (existing) await prisma.reminder.deleteMany({ where: { walletId, userId } });
    return;
  }
  const data = {
    title: `Pagar tarjeta ${wallet.name}`,
    description: "Recordatorio automático de tu tarjeta de crédito.",
    dueDate: nextPaymentDate(wallet.paymentDay!, await getUserNow()),
    isRecurring: true,
    recurrenceFrequency: "MONTHLY" as const,
    status: "PENDING" as const,
  };
  if (existing) await prisma.reminder.update({ where: { id: existing.id }, data });
  else await prisma.reminder.create({ data: { ...data, userId, walletId } });
}

/** Crea una cuenta o, con id, la edita. */
export async function saveWalletAction(_prev: WalletActionState, formData: FormData): Promise<WalletActionState> {
  const userId = await requireUserId();
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = walletSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    kind: formData.get("kind"),
    balance: formData.get("balance") || "0",
    creditLimit: formData.get("creditLimit") ?? "",
    statementDay: formData.get("statementDay") ?? "",
    paymentDay: formData.get("paymentDay") ?? "",
  });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const d = parsed.data;
  const isCard = d.kind === "CREDIT_CARD";
  const data = {
    name: d.name,
    kind: d.kind,
    // En una tarjeta lo que se debe es saldo negativo.
    initialBalance: isCard ? -d.balance : d.balance,
    creditLimit: isCard ? d.creditLimit : null,
    statementDay: isCard ? d.statementDay : null,
    paymentDay: isCard ? d.paymentDay : null,
  };

  let walletId = d.id;
  try {
    if (walletId) {
      const res = await prisma.wallet.updateMany({ where: { id: walletId, userId }, data });
      if (res.count === 0) return { message: "No encontramos esa cuenta." };
    } else {
      walletId = (await prisma.wallet.create({ data: { ...data, userId } })).id;
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { errors: { name: ["Ya tienes una cuenta con ese nombre"] } };
    }
    throw error;
  }

  await syncCardReminder(userId, walletId);
  revalidateAll();
  return { success: true };
}

/** Archivar oculta la cuenta de los formularios sin borrar su historial. */
export async function toggleArchiveWalletAction(walletId: string) {
  const userId = await requireUserId();
  if (!userId) return;
  if (await writeBlockedMessage(userId)) return;
  const wallet = await prisma.wallet.findFirst({ where: { id: walletId, userId } });
  if (!wallet) return;
  await prisma.wallet.update({ where: { id: walletId }, data: { archived: !wallet.archived } });
  await syncCardReminder(userId, walletId);
  revalidateAll();
}

/**
 * Borra la cuenta y sus transferencias. Los ingresos y gastos se conservan,
 * pero quedan "sin cuenta".
 */
export async function deleteWalletAction(walletId: string) {
  const userId = await requireUserId();
  if (!userId) return;
  await prisma.wallet.deleteMany({ where: { id: walletId, userId } });
  revalidateAll();
  revalidatePath("/reportes");
}

export async function createTransferAction(_prev: WalletActionState, formData: FormData): Promise<WalletActionState> {
  const userId = await requireUserId();
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = transferSchema.safeParse({
    fromWalletId: formData.get("fromWalletId"),
    toWalletId: formData.get("toWalletId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const d = parsed.data;
  const owned = await prisma.wallet.count({ where: { userId, id: { in: [d.fromWalletId, d.toWalletId] } } });
  if (owned !== 2) return { message: "No encontramos esas cuentas." };

  await prisma.transfer.create({
    data: {
      userId,
      fromWalletId: d.fromWalletId,
      toWalletId: d.toWalletId,
      amount: d.amount,
      date: new Date(d.date),
      note: d.note || null,
    },
  });
  revalidateAll();
  return { success: true };
}

export async function deleteTransferAction(transferId: string) {
  const userId = await requireUserId();
  if (!userId) return;
  await prisma.transfer.deleteMany({ where: { id: transferId, userId } });
  revalidateAll();
}
