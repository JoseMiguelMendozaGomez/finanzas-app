"use client";

import Link from "next/link";
import AppLogo from "@/components/ui/AppLogo";
import NavIcon from "@/components/dashboard/NavIcon";
import { QUICK_ADD_LINKS } from "@/components/dashboard/QuickAddFab";
import UserAvatarImage from "@/components/ui/UserAvatarImage";
import ThemeToggle from "@/components/ui/ThemeToggle";
import HideAmountsToggle from "@/components/ui/HideAmountsToggle";
import type { DashboardUser } from "@/components/dashboard/types";

interface DashboardTopbarProps {
  onMenuClick: () => void;
  user?: DashboardUser;
  pendingCount?: number;
}

export default function DashboardTopbar({
  onMenuClick,
  user,
  pendingCount = 0,
}: DashboardTopbarProps) {
  return (
    <header className="h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800 flex items-center px-4 sm:px-6 gap-3 sticky top-0 z-20 print:hidden">
      {/* Botón hamburguesa — solo mobile */}
      <button
        onClick={onMenuClick}
        data-tour="menu"
        className="relative lg:hidden w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
        aria-label={pendingCount > 0 ? `Abrir menú de navegación (${pendingCount} por confirmar)` : "Abrir menú de navegación"}
      >
        {pendingCount > 0 && (
          <span
            data-pending-menu
            className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] leading-4 font-semibold text-center tabular-nums"
            aria-hidden="true"
          >
            {pendingCount > 99 ? "99+" : pendingCount}
          </span>
        )}
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>

      {/* Separador visual mobile */}
      <div className="lg:hidden w-px h-5 bg-slate-200 dark:bg-slate-700 shrink-0" />

      {/* Logo en el celular (en computadora ya está en el menú lateral) */}
      <div className="flex-1 min-w-0">
        <div className="lg:hidden min-w-0 flex">
          <AppLogo href="/dashboard" size="sm" fluid />
        </div>
      </div>

      {/* Registrar rápido — en computadora (en el celular está el botón flotante) */}
      <div data-tour="anotar" className="hidden lg:flex items-center gap-2 mr-1">
        <Link
          href={QUICK_ADD_LINKS.EXPENSE}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-sm font-semibold bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 transition-colors"
        >
          <span aria-hidden="true">−</span> Gasto
        </Link>
        <Link
          href={QUICK_ADD_LINKS.INCOME}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-sm font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20 transition-colors"
        >
          <span aria-hidden="true">+</span> Ingreso
        </Link>
      </div>

      {/* Acciones del header */}
      <div className="flex items-center gap-2">
        <div data-tour="ocultar" className="flex">
          <HideAmountsToggle />
        </div>
        <ThemeToggle />

        {/* Por confirmar (computadora; en el celular el número va sobre el botón del menú) */}
        {pendingCount > 0 && (
          <Link
            href="/por-confirmar"
            className="relative hidden lg:flex w-9 h-9 items-center justify-center rounded-xl text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label={`${pendingCount} gastos por confirmar`}
            data-pending-topbar
          >
            <NavIcon name="inbox" />
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] leading-4 font-semibold text-center tabular-nums">
              {pendingCount > 99 ? "99+" : pendingCount}
            </span>
          </Link>
        )}

        {/* Recordatorios */}
        <Link
          href="/recordatorios"
          data-tour="recordatorios"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          aria-label="Ver recordatorios"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.75}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
        </Link>

        {/* Divider */}
        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />

        {/* Avatar de usuario → perfil */}
        <Link
          href="/perfil"
          data-tour="perfil"
          className="flex items-center gap-2.5 pl-1 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          aria-label="Ir a tu perfil"
        >
          <UserAvatarImage
            userId={user?.id}
            name={user?.name}
            email={user?.email}
            avatarUpdatedAt={user?.avatarUpdatedAt}
            size="sm"
          />
          <span className="text-slate-700 dark:text-slate-300 text-sm font-medium hidden sm:block">
            {user?.name || user?.email || "Usuario"}
          </span>
        </Link>
      </div>
    </header>
  );
}
