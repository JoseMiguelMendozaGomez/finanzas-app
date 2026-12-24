import { prisma } from "@/lib/prisma/client";
import type { WalletLite, TransferLite } from "./balances";

/** Cuentas del usuario (activas primero), con montos como number. */
export async function getWallets(userId: string): Promise<WalletLite[]> {
  const wallets = await prisma.wallet.findMany({
    where: { userId },
    orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
  });
  return wallets.map((w) => ({
    id: w.id,
    name: w.name,
    kind: w.kind,
    initialBalance: w.initialBalance.toNumber(),
    creditLimit: w.creditLimit?.toNumber() ?? null,
    statementDay: w.statementDay,
    paymentDay: w.paymentDay,
    archived: w.archived,
  }));
}

export async function getTransfers(userId: string): Promise<(TransferLite & { note: string | null })[]> {
  const transfers = await prisma.transfer.findMany({
    where: { userId },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return transfers.map((t) => ({
    id: t.id,
    amount: t.amount.toNumber(),
    date: t.date,
    fromWalletId: t.fromWalletId,
    toWalletId: t.toWalletId,
    note: t.note,
  }));
}
