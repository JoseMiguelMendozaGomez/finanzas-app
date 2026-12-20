import Link from "next/link";
import UserAvatarImage from "@/components/ui/UserAvatarImage";
import ThemeToggle from "@/components/ui/ThemeToggle";
import type { DashboardUser } from "@/components/dashboard/types";

interface DashboardTopbarProps {
  onMenuClick: () => void;
  user?: DashboardUser;
}

export default function DashboardTopbar({
  onMenuClick,
  user,
}: DashboardTopbarProps) {
  return (
    <header className="h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800 flex items-center px-4 sm:px-6 gap-3 sticky top-0 z-20">
      {/* Botón hamburguesa — solo mobile */}
      <button
        onClick={onMenuClick}
        className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
        aria-label="Abrir menú de navegación"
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
            strokeWidth={2}
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>

      {/* Separador visual mobile */}
      <div className="lg:hidden w-px h-5 bg-slate-200 dark:bg-slate-700 shrink-0" />

      {/* Breadcrumb / espacio flexible */}
      <div className="flex-1 min-w-0" />

      {/* Acciones del header */}
      <div className="flex items-center gap-2">
        <ThemeToggle />

        {/* Recordatorios */}
        <Link
          href="/recordatorios"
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
