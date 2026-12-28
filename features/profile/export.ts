"use server";

import { CAPTURE_EMAIL_DOMAIN } from "@/features/capture/queries";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { securityEmail } from "@/lib/auth/security-email";
import { allowRequest, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { logError } from "@/lib/monitoring/log-error";
import { getUserTimeZone } from "@/lib/utils/user-time";

export type ExportResult = { ok: true; json: string; fileName: string } | { ok: false; message: string };

const num = (d: { toString(): string } | null | undefined) => (d == null ? null : Number(d.toString()));
const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const at = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/**
 * "Descargar mis datos" (derecho de acceso y portabilidad, Ley 81 de 2019): todo lo que
 * Inverza guarda de la cuenta, en JSON. Nunca incluye la contraseña (ni su hash) ni los
 * códigos de sesión. Las fotos no van en el archivo (se ven y descargan en la app).
 */
export async function exportMyDataAction(): Promise<ExportResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, message: "Tu sesión terminó. Vuelve a entrar." };
  if (!(await allowRequest("FORMS_LIMITER", "exportar"))) return { ok: false, message: TOO_MANY_MESSAGE };

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        emailVerified: true,
        createdAt: true,
        termsAcceptedAt: true,
        signupSource: true,
        hashedPassword: true,
        avatar: { select: { updatedAt: true } },
        accounts: { select: { provider: true } },
      },
    });
    if (!user) return { ok: false, message: "Tu sesión terminó. Vuelve a entrar." };

    // Una consulta después de otra (como el resto de la app): pocas conexiones a la vez.
    const wallets = await prisma.wallet.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
    const categories = await prisma.category.findMany({
      where: { userId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      include: { budget: { select: { amount: true } } },
    });
    const transactions = await prisma.transaction.findMany({
      where: { userId },
      orderBy: { date: "asc" },
      include: {
        category: { select: { name: true } },
        wallet: { select: { name: true } },
        receipt: { select: { updatedAt: true } },
      },
    });
    const transfers = await prisma.transfer.findMany({
      where: { userId },
      orderBy: { date: "asc" },
      include: { fromWallet: { select: { name: true } }, toWallet: { select: { name: true } } },
    });
    const goals = await prisma.goal.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
    const reminders = await prisma.reminder.findMany({ where: { userId }, orderBy: { dueDate: "asc" } });
    const rules = await prisma.categoryRule.findMany({
      where: { userId },
      orderBy: { keyword: "asc" },
      include: { category: { select: { name: true } } },
    });
    const monthly = await prisma.monthlyBudget.findUnique({ where: { userId } });
    const feedback = await prisma.feedback.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
    const captures = await prisma.pendingExpense.findMany({ where: { userId }, orderBy: { occurredAt: "asc" } });
    const capture = await prisma.captureToken.findUnique({ where: { userId } });

    const tipo = (t: "INCOME" | "EXPENSE") => (t === "INCOME" ? "ingreso" : "gasto");
    const data = {
      archivo: "Copia de tus datos de Inverza",
      formato: 1,
      generado: new Date().toISOString(),
      nota: "Montos en dólares (USD). Fechas de movimientos en AAAA-MM-DD. No incluye tu contraseña ni las fotos.",
      cuenta: {
        nombre: user.name,
        correo: user.email,
        correoVerificado: at(user.emailVerified),
        creada: at(user.createdAt),
        aceptoTerminos: at(user.termsAcceptedAt),
        llegoDesde: user.signupSource,
        entraConContrasena: user.hashedPassword !== null,
        entraCon: user.accounts.map((a) => a.provider),
        tieneFotoDePerfil: Boolean(user.avatar),
      },
      cuentasYTarjetas: wallets.map((w) => ({
        nombre: w.name,
        tipo: { CASH: "efectivo", BANK: "banco", SAVINGS: "ahorros", CREDIT_CARD: "tarjeta de crédito" }[w.kind],
        saldoInicial: num(w.initialBalance),
        limite: num(w.creditLimit),
        diaDeCorte: w.statementDay,
        diaDePago: w.paymentDay,
        archivada: w.archived,
        creada: at(w.createdAt),
      })),
      categorias: categories.map((c) => ({
        nombre: c.name,
        tipo: tipo(c.type),
        color: c.color,
        icono: c.icon,
        presupuestoMensual: num(c.budget?.amount),
      })),
      topeDeGastoMensual: num(monthly?.amount),
      movimientos: transactions.map((t) => ({
        fecha: day(t.date),
        tipo: tipo(t.type),
        monto: num(t.amount),
        categoria: t.category.name,
        cuenta: t.wallet?.name ?? null,
        descripcion: t.description,
        notas: t.notes,
        repite: t.isRecurring ? t.recurrenceFrequency : null,
        fechasExcluidas: t.excludedDates.map(day),
        tieneRecibo: Boolean(t.receipt),
        creado: at(t.createdAt),
      })),
      transferencias: transfers.map((t) => ({
        fecha: day(t.date),
        monto: num(t.amount),
        desde: t.fromWallet.name,
        hacia: t.toWallet.name,
        nota: t.note,
      })),
      metas: goals.map((g) => ({
        nombre: g.name,
        objetivo: num(g.targetAmount),
        ahorrado: num(g.currentAmount),
        fechaLimite: day(g.deadline),
        creada: at(g.createdAt),
      })),
      recordatorios: reminders.map((r) => ({
        titulo: r.title,
        descripcion: r.description,
        vence: day(r.dueDate),
        estado: r.status === "PAID" ? "pagado" : "pendiente",
        repite: r.isRecurring ? r.recurrenceFrequency : null,
        avisoPorCorreo: r.notifyOffset,
      })),
      reglasDeCategoria: rules.map((r) => ({ siLaDescripcionContiene: r.keyword, categoria: r.category.name })),
      comentariosEnviados: feedback.map((f) => ({ fecha: at(f.createdAt), tipo: f.kind, mensaje: f.message })),
      // Sin la clave ni su hash: solo si está conectada y la dirección de correo.
      capturaAutomatica: capture
        ? {
            claveActiva: Boolean(capture.tokenHash) && !capture.revokedAt,
            direccionDeCorreo: `${capture.emailAlias}@${CAPTURE_EMAIL_DOMAIN}`,
            ultimaCaptura: at(capture.lastUsedAt),
            correosNoEntendidos: capture.unparsedCount,
          }
        : null,
      comprasCapturadas: captures.map((c) => ({
        fecha: at(c.occurredAt),
        comercio: c.merchant,
        monto: c.amountCents / 100,
        moneda: c.currency,
        tarjetaUltimos4: c.cardLast4,
        llegoPor: c.sources,
        estado: c.status === "PENDING" ? "por confirmar" : c.status === "CONFIRMED" ? "confirmada" : "descartada",
      })),
    };

    // Aviso: si alguien más descargó tus datos, te enteras.
    await sendEmail({
      to: user.email,
      subject: "Descargaste una copia de tus datos — Inverza",
      html: securityEmail(
        "Se descargó una copia de todos tus datos de Inverza desde tu cuenta.",
        "Si no fuiste tú, cambia tu contraseña desde Perfil: eso cierra la sesión en todos los dispositivos.",
        await getUserTimeZone()
      ),
    }).catch(() => {});

    return {
      ok: true,
      json: JSON.stringify(data, null, 2),
      fileName: `inverza-mis-datos-${new Date().toISOString().slice(0, 10)}.json`,
    };
  } catch (error) {
    await logError({
      source: "server",
      message: `Descargar mis datos: ${error instanceof Error ? error.message : String(error)}`,
      path: "/perfil",
      stack: error instanceof Error ? error.stack : null,
      userId,
    });
    return { ok: false, message: "No pudimos preparar tu copia. Intenta de nuevo en un momento." };
  }
}
