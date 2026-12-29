"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CategoryIcon } from "@/components/ui";
import BudgetBar from "@/components/dashboard/BudgetBar";
import { QUICK_ADD_LINKS } from "@/components/dashboard/QuickAddFab";
import { getGreeting } from "@/features/profile/greeting";
import type { DashboardOverviewData } from "@/features/dashboard/overview";
import type { BudgetProgressItem, TotalBudgetProgress } from "@/features/budgets/progress";
import type { AchievementsData } from "@/features/achievements/compute";
import type { WalletKindValue } from "@/features/wallets/balances";
import WalletIcon from "@/components/dashboard/wallets/WalletIcon";
import AchievementsCard from "@/components/dashboard/AchievementsCard";
import NavIcon from "@/components/dashboard/NavIcon";
import GuidedTour from "@/components/dashboard/GuidedTour";
import type { CategoryIconName } from "@/features/transactions/default-categories";
import { MONTH_NAMES, addMonths } from "@/lib/utils/dates";
import { dueDateStatus } from "@/lib/utils/reminders";
import { formatMoney } from "@/lib/format";

export interface OverviewGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
}

export interface OverviewWallets {
  netWorth: number;
  items: { id: string; name: string; kind: WalletKindValue; balance: number }[];
  /** Tarjeta con pago pendiente más cercano. */
  cardDue: { name: string; toPay: number; due: string } | null;
}

export interface OverviewReminder {
  id: string;
  title: string;
  dueDate: string;
  status: string;
}

interface DashboardOverviewProps {
  data: DashboardOverviewData;
  /** Ingresos menos gastos de toda la historia, hasta hoy. */
  allTimeBalance: number;
  budgets: BudgetProgressItem[];
  totalBudget: TotalBudgetProgress | null;
  wallets: OverviewWallets | null;
  achievements: AchievementsData;
  goals: OverviewGoal[];
  reminders: OverviewReminder[];
  userName: string | null;
  /** Gastos capturados (Apple Pay / correo) que esperan confirmación. */
  pendingCount?: number;
}

const card = "bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 sm:p-6";
const cardTitle = "text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest";
const linkCls = "text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700";

function signed(value: number) {
  return `${value < 0 ? "-" : ""}${formatMoney(Math.abs(value))}`;
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-PA", { day: "2-digit", month: "short", timeZone: "UTC" });
}

export default function DashboardOverview({
  data,
  allTimeBalance,
  budgets,
  totalBudget,
  wallets,
  achievements,
  goals,
  reminders,
  userName,
  pendingCount = 0,
}: DashboardOverviewProps) {
  // Saludo y fecha en el cliente: la hora local solo existe en el navegador
  // (igual que antes, evita un desajuste de hidratación).
  const [greeting, setGreeting] = useState("Hola");
  const [today, setToday] = useState("");
  useEffect(() => {
    const now = new Date();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGreeting(getGreeting(now));
    setToday(now.toLocaleDateString("es-PA", { weekday: "long", day: "numeric", month: "long" }));
  }, []);

  const monthName = MONTH_NAMES[data.month].toLowerCase();
  const prevMonthName = MONTH_NAMES[addMonths(data.year, data.month, -1).month].toLowerCase();
  const monthBalance = data.current.income - data.current.expense;
  const change = data.expenseChangePct;
  const overBudget = budgets.filter((b) => b.status === "over");
  const nearBudget = budgets.filter((b) => b.status === "warning");
  // Aviso: primero el tope total, luego las categorías.
  const budgetAlerts: React.ReactNode[] = [];
  if (totalBudget?.status === "over") budgetAlerts.push(<>Te pasaste de tu tope del mes por <span className="money">{formatMoney(totalBudget.spent - totalBudget.budget)}</span>.</>);
  else if (totalBudget?.status === "warning") budgetAlerts.push(`Ya usaste el ${Math.round(totalBudget.pct)} % de tu tope del mes.`);
  if (overBudget.length) budgetAlerts.push(`Te pasaste del presupuesto en ${overBudget.map((b) => b.name).join(", ")}.`);
  else if (nearBudget.length) budgetAlerts.push(`Casi llegas al presupuesto en ${nearBudget.map((b) => b.name).join(", ")}.`);
  const budgetAlertOver = totalBudget?.status === "over" || overBudget.length > 0;

  // Lado a lado solo si caben sin partir el texto; si no, uno debajo del otro (mismo tamaño).
  const quickActions = (
    <div className="@container"><div className="grid grid-cols-1 @[19.5rem]:grid-cols-2 gap-3">
      <Link
        href={QUICK_ADD_LINKS.EXPENSE}
        className="flex items-center justify-center gap-2 h-12 px-3 whitespace-nowrap rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm text-sm font-semibold text-red-700 dark:text-red-400 hover:shadow-md active:scale-[0.98] transition"
      >
        <span className="shrink-0 w-6 h-6 rounded-full bg-red-50 dark:bg-red-500/15 flex items-center justify-center" aria-hidden="true">−</span>
        Registrar gasto
      </Link>
      <Link
        href={QUICK_ADD_LINKS.INCOME}
        className="flex items-center justify-center gap-2 h-12 px-3 whitespace-nowrap rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:shadow-md active:scale-[0.98] transition"
      >
        <span className="shrink-0 w-6 h-6 rounded-full bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center" aria-hidden="true">+</span>
        Registrar ingreso
      </Link>
    </div></div>
  );

  return (
    <div className="space-y-6">
      {/* Saludo */}
      <div>
        <p className="text-sm text-slate-500 dark:text-slate-400 first-letter:uppercase min-h-5">{today}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
          {greeting}
          {userName ? `, ${userName}` : ""}
        </h1>
      </div>

      {pendingCount > 0 && (
        <Link
          href="/por-confirmar"
          data-pending-card
          className="flex items-center gap-4 rounded-2xl border border-blue-100 dark:border-blue-500/20 bg-blue-50 dark:bg-blue-500/10 p-4 sm:p-5 hover:bg-blue-100/70 dark:hover:bg-blue-500/15 transition-colors"
        >
          <span className="shrink-0 w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center">
            <NavIcon name="inbox" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-900 dark:text-slate-50">
              Tienes {pendingCount} {pendingCount === 1 ? "gasto" : "gastos"} por confirmar
            </span>
            <span className="block text-sm text-slate-600 dark:text-slate-300">Llegaron solos desde tu tarjeta. Revisa y confirma con un toque.</span>
          </span>
          <span aria-hidden="true" className="text-blue-600 dark:text-blue-400 text-xl">›</span>
        </Link>
      )}

      <GuidedTour enabled={!data.hasAnyTransaction} />

      {!data.hasAnyTransaction && (
        <section data-first-visit className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm p-6 sm:p-8 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Empieza con tu primer gasto</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Anota lo que gastes hoy, aunque sea un café. En pocos días verás a dónde se va tu plata.
            </p>
          </div>
          {quickActions}
        </section>
      )}

      {!data.hasAnyTransaction ? null : (
        <>
          {/* Balance del mes */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900 text-white shadow-lg shadow-blue-900/20 p-6 sm:p-8">
            <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/10" aria-hidden="true" />
            <div className="absolute -right-4 bottom-[-5rem] w-40 h-40 rounded-full bg-accent-400/20" aria-hidden="true" />
            <div className="relative">
              <p className="text-sm font-medium text-white/80">Balance de {monthName}</p>
              <p className="money mt-1 text-4xl sm:text-5xl font-bold tabular-nums tracking-tight">{signed(monthBalance)}</p>

              <div className="mt-5 grid grid-cols-2 gap-4 max-w-sm">
                <div>
                  <p className="text-xs text-white/70">Ingresos</p>
                  <p className="money text-lg font-semibold tabular-nums">{formatMoney(data.current.income)}</p>
                </div>
                <div>
                  <p className="text-xs text-white/70">Gastos</p>
                  <p className="money text-lg font-semibold tabular-nums">{formatMoney(data.current.expense)}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {change !== null && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium">
                    <span aria-hidden="true">{change <= 0 ? "↓" : "↑"}</span>
                    {Math.abs(change) < 1
                      ? `Gastas lo mismo que a esta altura de ${prevMonthName}`
                      : `Gastas ${Math.abs(Math.round(change))}% ${change < 0 ? "menos" : "más"} que a esta altura de ${prevMonthName}`}
                  </span>
                )}
                {data.topExpense && (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium">
                    Mayor gasto: {data.topExpense.name} · <span className="money ml-1">{formatMoney(data.topExpense.total)}</span>
                  </span>
                )}
              </div>

              <p className="mt-4 text-xs text-white/70">
                Balance acumulado: <span className="money font-semibold text-white tabular-nums">{signed(allTimeBalance)}</span>
              </p>
            </div>
          </section>

          {quickActions}

          {/* Aviso de presupuestos */}
          {budgetAlerts.length > 0 && (
            <div
              className={`rounded-2xl border px-4 py-3 text-sm ${
                budgetAlertOver
                  ? "bg-red-50 border-red-100 text-red-800 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300"
                  : "bg-amber-50 border-amber-100 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300"
              }`}
              role="status"
            >
              {budgetAlerts.map((a, i) => <span key={i}>{i > 0 ? " " : ""}{a}</span>)}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Cuentas */}
            {wallets && (
              <section className={card}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className={cardTitle}>Tus cuentas</h2>
                  <Link href="/cuentas" className={linkCls}>Ver cuentas</Link>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tu dinero hoy</p>
                <p className="money text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums mb-3">{signed(wallets.netWorth)}</p>
                <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {wallets.items.slice(0, 4).map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="flex items-center gap-2 min-w-0 text-sm text-slate-700 dark:text-slate-200">
                        <WalletIcon kind={w.kind} className="w-4 h-4 shrink-0 text-slate-400" />
                        <span className="truncate">{w.name}</span>
                      </span>
                      <span className={`money text-sm font-semibold tabular-nums shrink-0 ${w.balance < 0 ? "text-red-600 dark:text-red-400" : "text-slate-800 dark:text-slate-100"}`}>
                        {signed(w.balance)}
                      </span>
                    </li>
                  ))}
                </ul>
                {wallets.cardDue && (
                  <p className="mt-3 text-xs rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 px-3 py-2">
                    Paga <span className="money font-semibold">{formatMoney(wallets.cardDue.toPay)}</span> de {wallets.cardDue.name} antes del {shortDate(wallets.cardDue.due)}.
                  </p>
                )}
              </section>
            )}

            <AchievementsCard data={achievements} />

            {/* Últimos movimientos */}
            <section className={card}>
              <div className="flex items-center justify-between mb-3">
                <h2 className={cardTitle}>Últimos movimientos</h2>
                <Link href="/resumen" className={linkCls}>Ver todo</Link>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {data.recent.map((t) => {
                  const color = t.categoryColor ?? "var(--color-slate-500)";
                  return (
                    <li key={t.id} className="flex items-center gap-3 py-2.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: t.categoryColor ? `${t.categoryColor}1a` : "var(--color-slate-100)", color }}
                      >
                        <CategoryIcon name={(t.categoryIcon as CategoryIconName) ?? "other"} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                          {t.description || t.categoryName}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500">
                          {t.categoryName} · {shortDate(t.date)}
                        </p>
                      </div>
                      <p
                        className={`money text-sm font-semibold tabular-nums shrink-0 ${
                          t.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {t.type === "INCOME" ? "+" : "-"}
                        {formatMoney(t.amount)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Presupuestos */}
            <section className={card}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={cardTitle}>Presupuestos de {monthName}</h2>
                <Link href="/categorias" className={linkCls}>{budgets.length ? "Editar" : "Crear"}</Link>
              </div>
              {totalBudget && (
                <div className="mb-4 pb-4 border-b border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Total del mes</span>
                    <span className="money text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {totalBudget.status === "over"
                        ? `Te pasaste ${formatMoney(totalBudget.spent - totalBudget.budget)}`
                        : `Quedan ${formatMoney(totalBudget.budget - totalBudget.spent)}`}
                    </span>
                  </div>
                  <BudgetBar item={{ ...totalBudget, name: "Total del mes" }} />
                </div>
              )}
              {budgets.length === 0 && !totalBudget ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Ponle un tope mensual a tus gastos (comida, salidas…) y aquí verás cuánto te queda. Se crean en{" "}
                  <Link href="/categorias" className="font-medium text-blue-600 dark:text-blue-400">Categorías</Link>.
                </p>
              ) : (
                <ul className="space-y-4">
                  {budgets.slice(0, 4).map((b) => (
                    <li key={b.categoryId}>
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{b.name}</span>
                        <span className="money text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {b.status === "over"
                            ? `Te pasaste ${formatMoney(b.spent - b.budget)}`
                            : `Quedan ${formatMoney(b.budget - b.spent)}`}
                        </span>
                      </div>
                      <BudgetBar item={b} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Próximos pagos */}
            <section className={card}>
              <div className="flex items-center justify-between mb-3">
                <h2 className={cardTitle}>Próximos pagos</h2>
                <Link href="/recordatorios" className={linkCls}>Ver todos</Link>
              </div>
              {reminders.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">No tienes pagos pendientes. 🎉</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {reminders.map((r) => {
                    const st = dueDateStatus(new Date(r.dueDate), r.status, { year: data.year, month: data.month, day: data.day });
                    return (
                      <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{r.title}</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500">{shortDate(r.dueDate)}</p>
                        </div>
                        <span suppressHydrationWarning className={`text-xs font-medium px-2.5 py-1 rounded-full shrink-0 ${st.tone}`}>
                          {st.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Metas */}
            <section className={card}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={cardTitle}>Metas de ahorro</h2>
                <Link href="/metas" className={linkCls}>{goals.length ? "Ver todas" : "Crear"}</Link>
              </div>
              {goals.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  ¿Ahorras para algo? Crea una meta y sigue tu avance.
                </p>
              ) : (
                <ul className="space-y-4">
                  {goals.map((g) => {
                    const pct = g.targetAmount > 0 ? Math.min((g.currentAmount / g.targetAmount) * 100, 100) : 0;
                    return (
                      <li key={g.id}>
                        <div className="flex items-baseline justify-between gap-2 mb-1.5">
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{g.name}</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                            {Math.round(pct)}% de <span className="money">{formatMoney(g.targetAmount)}</span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full rounded-full bg-blue-500 transition-[width] duration-500" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
