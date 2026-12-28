"use client";

import { Suspense, useState } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import DashboardTopbar from "@/components/dashboard/DashboardTopbar";
import IdleLogoutWatcher from "@/components/dashboard/IdleLogoutWatcher";
import OfflineSyncManager from "@/components/dashboard/OfflineSyncManager";
import OfflinePages from "@/components/pwa/OfflinePages";
import QuickAddFab from "@/components/dashboard/QuickAddFab";
import type { DashboardUser } from "@/components/dashboard/types";

interface DashboardShellProps {
  children: React.ReactNode;
  user?: DashboardUser;
  pendingCount?: number;
}

/**
 * Shell del dashboard — gestiona el estado del sidebar mobile.
 * Es el único componente cliente en la cadena del layout.
 */
export default function DashboardShell({
  children,
  user,
  pendingCount = 0,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    // h-dvh: en el celular, 100vh incluye la barra del navegador y corta el final.
    <div className="flex h-dvh bg-slate-50 dark:bg-slate-800/60 overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white">
      <IdleLogoutWatcher />
      <OfflineSyncManager />
      <OfflinePages />
      {/* Sidebar */}
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        pendingCount={pendingCount}
      />

      {/* Área derecha: topbar + contenido */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden print:overflow-visible">
        <DashboardTopbar onMenuClick={() => setMobileOpen(true)} user={user} pendingCount={pendingCount} />

        {/* Scroll container del contenido */}
        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-[calc(2rem+env(safe-area-inset-bottom))]">
            {children}
          </div>
        </main>
      </div>

      {/* useSearchParams necesita un límite de Suspense */}
      <Suspense fallback={null}>
        <QuickAddFab />
      </Suspense>
    </div>
  );
}
