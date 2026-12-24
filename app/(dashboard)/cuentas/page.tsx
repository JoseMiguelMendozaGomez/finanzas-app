import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAllTransactions } from "@/features/transactions/queries";
import { getTransfers, getWallets } from "@/features/wallets/queries";
import { computeCardStatus, computeWalletBalances, netWorth } from "@/features/wallets/balances";
import { getUserNow } from "@/lib/utils/user-time";
import { dayParts } from "@/lib/utils/timezone";
import WalletsView from "@/components/dashboard/wallets/WalletsView";

export const metadata: Metadata = {
  title: "Cuentas — Inverza",
  description: "Saldos de tus cuentas y tarjetas de crédito.",
};

export default async function CuentasPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  const [wallets, transfers, transactions] = await Promise.all([
    getWallets(userId),
    getTransfers(userId),
    getAllTransactions(userId),
  ]);

  const now = await getUserNow();
  const balances = computeWalletBalances(wallets, transactions, transfers, now);
  const cards = Object.fromEntries(
    wallets
      .filter((w) => w.kind === "CREDIT_CARD")
      .map((w) => [w.id, computeCardStatus(w, balances.get(w.id) ?? 0, transactions, transfers, now)])
  );

  return (
    <WalletsView
      wallets={wallets}
      balances={Object.fromEntries(balances)}
      cards={cards}
      transfers={transfers}
      netWorth={netWorth(wallets, balances)}
      today={dayParts(now)}
    />
  );
}
