"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import type { DayParts } from "@/lib/utils/timezone";
import { PageHeader, ConfirmDialog } from "@/components/ui";
import {
  deleteTransferAction,
  deleteWalletAction,
  toggleArchiveWalletAction,
} from "@/features/wallets/actions";
import { WALLET_KIND_LABELS, type CardStatus, type WalletLite } from "@/features/wallets/balances";
import { formatMoney } from "@/lib/format";
import WalletIcon from "./WalletIcon";
import WalletForm from "./WalletForm";
import TransferForm, { type TransferPreset } from "./TransferForm";

interface TransferRow {
  id: string;
  amount: number;
  date: Date;
  fromWalletId: string;
  toWalletId: string;
  note: string | null;
}

interface WalletsViewProps {
  wallets: WalletLite[];
  balances: Record<string, number>;
  cards: Record<string, CardStatus>;
  transfers: TransferRow[];
  netWorth: number;
  /** Hoy en la zona horaria de la persona. */
  today: DayParts;
}

type Panel = { type: "new" } | { type: "edit"; wallet: WalletLite } | { type: "transfer"; preset?: TransferPreset } | null;

const card = "bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm";
const fmtDate = (d: Date) => new Date(d).toLocaleDateString("es-PA", { day: "numeric", month: "short", timeZone: "UTC" });

export default function WalletsView({ wallets, balances, cards, transfers, netWorth, today }: WalletsViewProps) {
  const [panel, setPanel] = useState<Panel>(null);
  const [confirmDelete, setConfirmDelete] = useState<WalletLite | null>(null);
  const [confirmTransfer, setConfirmTransfer] = useState<WalletsViewProps["transfers"][number] | null>(null);
  const [pending, setPending] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const closePanel = useCallback(() => setPanel(null), []);

  const active = wallets.filter((w) => !w.archived);
  const archived = wallets.filter((w) => w.archived);
  const accounts = active.filter((w) => w.kind !== "CREDIT_CARD");
  const creditCards = active.filter((w) => w.kind === "CREDIT_CARD");
  const inAccounts = accounts.reduce((s, w) => s + (balances[w.id] ?? 0), 0);
  const cardDebt = creditCards.reduce((s, w) => s + (cards[w.id]?.debt ?? 0), 0);
  const nameOf = (id: string) => wallets.find((w) => w.id === id)?.name ?? "Cuenta borrada";

  async function handleDeleteTransfer() {
    if (!confirmTransfer) return;
    setPending(true);
    await deleteTransferAction(confirmTransfer.id);
    setPending(false);
    setConfirmTransfer(null);
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setPending(true);
    await deleteWalletAction(confirmDelete.id);
    setPending(false);
    setConfirmDelete(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cuentas"
        description={<>Tu dinero en efectivo, bancos y tarjetas de crédito. <Link href="/importar" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">Importar movimientos del banco</Link></>}
        actions={[
          panel ? undefined : { label: "+ Nueva cuenta", onClick: () => setPanel({ type: "new" }) },
          panel || active.length < 2 ? undefined : { label: "Transferir", onClick: () => setPanel({ type: "transfer" }) },
        ]}
      />

      {panel && (
        <div className={`${card} p-6 sm:p-8`}>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 mb-4">
            {panel.type === "new" ? "Nueva cuenta" : panel.type === "edit" ? `Editar ${panel.wallet.name}` : "Transferir entre cuentas"}
          </h2>
          {panel.type === "transfer" ? (
            <TransferForm wallets={active} balances={balances} preset={panel.preset} onDone={closePanel} />
          ) : (
            <WalletForm key={panel.type === "edit" ? panel.wallet.id : "new"} wallet={panel.type === "edit" ? panel.wallet : undefined} onDone={closePanel} />
          )}
        </div>
      )}

      {wallets.length === 0 ? (
        !panel && (
          <div className={`${card} p-8 text-center space-y-3`}>
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">Agrega tus cuentas</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Registra tu efectivo, tus cuentas del banco y tus tarjetas. Al anotar un gasto eliges de dónde salió, y aquí ves
              cuánto tienes en cada una y cuánto debes en tus tarjetas.
            </p>
            <button
              type="button"
              onClick={() => setPanel({ type: "new" })}
              className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors"
            >
              Crear mi primera cuenta
            </button>
          </div>
        )
      ) : (
        <>
          {/* Total */}
          <div className="rounded-2xl p-6 bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-sm">
            <p className="text-sm text-white/80">Tu dinero hoy</p>
            <p className="money text-3xl font-bold mt-1">
              {netWorth < 0 ? "-" : ""}
              {formatMoney(Math.abs(netWorth))}
            </p>
            <p className="text-sm text-white/80 mt-2">
              En cuentas <span className="money font-semibold text-white">{formatMoney(inAccounts)}</span>
              {creditCards.length > 0 && (
                <>
                  {" · "}Debes en tarjetas <span className="money font-semibold text-white">{formatMoney(cardDebt)}</span>
                </>
              )}
            </p>
          </div>

          {accounts.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Cuentas</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {accounts.map((w) => (
                  <WalletCard key={w.id} wallet={w} balance={balances[w.id] ?? 0} onEdit={() => setPanel({ type: "edit", wallet: w })} onDelete={() => setConfirmDelete(w)} />
                ))}
              </div>
            </section>
          )}

          {creditCards.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Tarjetas de crédito</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {creditCards.map((w) => (
                  <CreditCardCard
                    today={today}
                    key={w.id}
                    wallet={w}
                    status={cards[w.id]}
                    canPay={accounts.length > 0}
                    onPay={(amount) => setPanel({ type: "transfer", preset: { toWalletId: w.id, amount, note: `Pago de ${w.name}` } })}
                    onEdit={() => setPanel({ type: "edit", wallet: w })}
                    onDelete={() => setConfirmDelete(w)}
                  />
                ))}
              </div>
            </section>
          )}

          {archived.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showArchived ? "Ocultar" : "Ver"} cuentas archivadas ({archived.length})
              </button>
              {showArchived && (
                <ul className={`${card} mt-3 divide-y divide-slate-100 dark:divide-slate-700/60`}>
                  {archived.map((w) => (
                    <li key={w.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 min-w-0">
                        <WalletIcon kind={w.kind} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{w.name}</span>
                      </span>
                      <span className="flex items-center gap-3 shrink-0">
                        <button type="button" onClick={() => toggleArchiveWalletAction(w.id)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                          Reactivar
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(w)} className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline">
                          Eliminar
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {transfers.length > 0 && (
            <section className={`${card} p-6`}>
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">Transferencias recientes</h2>
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {transfers.slice(0, 10).map((t) => (
                  <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                        {nameOf(t.fromWalletId)} → {nameOf(t.toWalletId)}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 truncate">
                        {fmtDate(t.date)}
                        {t.note ? ` · ${t.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="money text-sm font-semibold text-slate-700 dark:text-slate-200">{formatMoney(t.amount)}</span>
                      <button
                        type="button"
                        onClick={() => setConfirmTransfer(t)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors"
                        aria-label="Eliminar transferencia"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmTransfer !== null}
        title="¿Eliminar esta transferencia?"
        description={
          confirmTransfer
            ? `${nameOf(confirmTransfer.fromWalletId)} → ${nameOf(confirmTransfer.toWalletId)} por ${formatMoney(confirmTransfer.amount)}. Los saldos de las dos cuentas vuelven a como estaban.`
            : ""
        }
        confirmLabel="Eliminar"
        danger
        pending={pending}
        onConfirm={handleDeleteTransfer}
        onCancel={() => setConfirmTransfer(null)}
      />

      <ConfirmDialog
        open={confirmDelete !== null}
        title={`¿Eliminar ${confirmDelete?.name ?? "esta cuenta"}?`}
        description="Se borran la cuenta y sus transferencias. Tus ingresos y gastos se conservan, pero quedan sin cuenta. Si solo quieres ocultarla, archívala."
        confirmLabel="Eliminar"
        danger
        pending={pending}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

function CardMenu({ wallet, onEdit, onDelete }: { wallet: WalletLite; onEdit: () => void; onDelete: () => void }) {
  const btn = "text-xs font-semibold hover:underline";
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onEdit} className={`${btn} text-blue-600 dark:text-blue-400`}>Editar</button>
      <button type="button" onClick={() => toggleArchiveWalletAction(wallet.id)} className={`${btn} text-slate-500 dark:text-slate-400`}>Archivar</button>
      <button type="button" onClick={onDelete} className={`${btn} text-red-600 dark:text-red-400`}>Eliminar</button>
    </div>
  );
}

function WalletCard({ wallet, balance, onEdit, onDelete }: { wallet: WalletLite; balance: number; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className={`${card} p-5 flex flex-col gap-4`}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
          <WalletIcon kind={wallet.kind} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{wallet.name}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500">{WALLET_KIND_LABELS[wallet.kind]}</p>
        </div>
      </div>
      <p className={`money text-2xl font-bold ${balance < 0 ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-slate-50"}`}>
        {balance < 0 ? "-" : ""}
        {formatMoney(Math.abs(balance))}
      </p>
      <CardMenu wallet={wallet} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

function CreditCardCard({
  wallet,
  status,
  canPay,
  onPay,
  onEdit,
  onDelete,
  today,
}: {
  today: DayParts;
  wallet: WalletLite;
  status: CardStatus | undefined;
  canPay: boolean;
  onPay: (amount: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const debt = status?.debt ?? 0;
  const credit = status?.credit ?? 0;
  const overLimit = wallet.creditLimit != null && debt > wallet.creditLimit ? debt - wallet.creditLimit : 0;
  const usedPct = wallet.creditLimit ? Math.min(100, (debt / wallet.creditLimit) * 100) : null;
  const cycle = status?.cycle;
  const daysToPay = cycle ? Math.ceil((cycle.paymentDue.getTime() - Date.UTC(today.year, today.month, today.day)) / 86_400_000) : null;

  return (
    <div className={`${card} p-5 space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400">
            <WalletIcon kind="CREDIT_CARD" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{wallet.name}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">Tarjeta de crédito</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          {credit > 0 ? (
            <>
              <p className="text-xs text-slate-400 dark:text-slate-500">Saldo a favor</p>
              <p className="money text-xl font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(credit)}</p>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-400 dark:text-slate-500">Debes</p>
              <p className="money text-xl font-bold text-slate-900 dark:text-slate-50">{formatMoney(debt)}</p>
            </>
          )}
        </div>
      </div>

      {wallet.creditLimit != null && usedPct != null && (
        <div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full ${usedPct >= 90 ? "bg-red-500" : usedPct >= 70 ? "bg-amber-500" : "bg-blue-600"}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Disponible <span className="money font-semibold">{formatMoney(Math.max(0, status?.available ?? 0))}</span> de{" "}
            <span className="money">{formatMoney(wallet.creditLimit)}</span>
          </p>
          {overLimit > 0 && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 mt-1" role="alert">
              Te pasaste del límite por <span className="money">{formatMoney(overLimit)}</span>.
            </p>
          )}
        </div>
      )}

      {cycle ? (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">Gastado este ciclo</p>
            <p className="money font-semibold text-slate-800 dark:text-slate-100">{formatMoney(status?.cycleSpent ?? 0)}</p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Próximo corte: {fmtDate(cycle.nextStatement)}</p>
          </div>
          <div className={`rounded-xl p-3 ${status && status.toPay > 0 && daysToPay != null && daysToPay <= 5 ? "bg-red-50 dark:bg-red-500/10" : "bg-slate-50 dark:bg-slate-800/60"}`}>
            <p className="text-xs text-slate-400 dark:text-slate-500">A pagar del último corte</p>
            <p className="money font-semibold text-slate-800 dark:text-slate-100">{formatMoney(status?.toPay ?? 0)}</p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
              {status && status.toPay > 0
                ? `Vence el ${fmtDate(cycle.paymentDue)}${daysToPay != null && daysToPay >= 0 ? ` (en ${daysToPay} ${daysToPay === 1 ? "día" : "días"})` : ""}`
                : "Al día"}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-400 dark:text-slate-500">Agrega el día de corte y de pago para ver tu ciclo y recibir el recordatorio.</p>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        {canPay && debt > 0 && (
          <button
            type="button"
            onClick={() => onPay(status?.toPay || debt)}
            className="py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            Pagar tarjeta
          </button>
        )}
        <CardMenu wallet={wallet} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </div>
  );
}
