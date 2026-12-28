"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { allowRequest, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { generateCaptureToken } from "@/lib/capture/token";
import { checkBudgetAlerts } from "@/features/push/budget-alerts";
import { confirmPending, type ConfirmResult } from "./confirm";
import { ensureCaptureToken } from "./queries";
import { confirmSchema, editConfirmSchema, idsSchema, manySchema } from "./schemas";

async function sessionUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

const EXPIRED = "Tu sesión expiró. Inicia sesión de nuevo.";

function refreshAfterConfirm(userId: string) {
  after(() => checkBudgetAlerts(userId));
  for (const p of ["/por-confirmar", "/dashboard", "/resumen", "/categorias", "/cuentas", "/reportes"]) revalidatePath(p);
}

// ─── Clave del atajo ───────────────────────────────────────────────────────

export type KeyResult = { ok: true; token: string; prefix: string } | { ok: false; message: string };

/**
 * Crea la clave o la cambia por una nueva (la anterior deja de valer al instante).
 * Devuelve la clave en claro UNA vez; en la base queda solo el hash. Si estaba revocada,
 * vuelve a encender la captura (también la del correo, con la misma dirección).
 */
export async function generateCaptureKeyAction(): Promise<KeyResult> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: EXPIRED };
  if (!(await allowRequest("FORMS_LIMITER", "captura-clave"))) return { ok: false, message: TOO_MANY_MESSAGE };
  await ensureCaptureToken(userId);
  const { token, hash, prefix } = generateCaptureToken();
  await prisma.captureToken.update({
    where: { userId },
    data: { tokenHash: hash, prefix, revokedAt: null, apiCount: 0, apiWindowStart: null },
  });
  revalidatePath("/conectar");
  return { ok: true, token, prefix };
}

/** Apaga la captura: la clave deja de valer y los correos a la dirección se rechazan. */
export async function revokeCaptureKeyAction(): Promise<{ ok: boolean; message?: string }> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: EXPIRED };
  await prisma.captureToken.updateMany({
    where: { userId },
    data: { tokenHash: null, prefix: null, revokedAt: new Date() },
  });
  revalidatePath("/conectar");
  return { ok: true };
}

// ─── Bandeja "Por confirmar" ───────────────────────────────────────────────

export async function confirmPendingAction(input: unknown): Promise<ConfirmResult> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: EXPIRED };
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Datos inválidos." };
  const { id, categoryId, newCategoryName } = parsed.data;
  const res = await confirmPending(userId, id, { categoryId, newCategoryName: categoryId ? undefined : newCategoryName });
  if (res.ok) refreshAfterConfirm(userId);
  return res;
}

export type EditConfirmResult = ConfirmResult & { errors?: Record<string, string[]> };

export async function editAndConfirmPendingAction(input: unknown): Promise<EditConfirmResult> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: EXPIRED };
  const parsed = editConfirmSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Revisa los datos.", errors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }
  const d = parsed.data;
  const res = await confirmPending(userId, d.id, {
    amount: Math.round(d.amount * 100) / 100,
    merchant: d.merchant,
    categoryId: d.categoryId,
    newCategoryName: d.categoryId ? undefined : d.newCategoryName,
    date: d.date,
    walletId: d.walletId || undefined,
  });
  if (res.ok) refreshAfterConfirm(userId);
  return res;
}

export async function discardPendingAction(id: unknown): Promise<{ ok: boolean; message?: string }> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: EXPIRED };
  const parsed = idsSchema.safeParse([id]);
  if (!parsed.success) return { ok: false, message: "Datos inválidos." };
  const { count } = await prisma.pendingExpense.updateMany({
    where: { id: parsed.data[0], userId, status: "PENDING" },
    data: { status: "DISCARDED", resolvedAt: new Date() },
  });
  revalidatePath("/por-confirmar");
  revalidatePath("/dashboard");
  return count === 1 ? { ok: true } : { ok: false, message: "Este gasto ya no está por confirmar." };
}

/** Confirmar todos (los que se ven en pantalla), cada uno con la categoría de su fila. */
export async function confirmManyPendingAction(items: unknown): Promise<{ ok: boolean; confirmed: string[]; failed: string[]; message?: string }> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, confirmed: [], failed: [], message: EXPIRED };
  const parsed = manySchema.safeParse(items);
  if (!parsed.success) return { ok: false, confirmed: [], failed: [], message: "Datos inválidos." };
  const confirmed: string[] = [];
  const failed: string[] = [];
  const seen = new Set<string>();
  for (const item of parsed.data) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const res = await confirmPending(userId, item.id, {
      categoryId: item.categoryId,
      newCategoryName: item.categoryId ? undefined : item.newCategoryName,
    }).catch(() => ({ ok: false as const, message: "" }));
    (res.ok ? confirmed : failed).push(item.id);
  }
  if (confirmed.length) refreshAfterConfirm(userId);
  return { ok: failed.length === 0, confirmed, failed };
}
