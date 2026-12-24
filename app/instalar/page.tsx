import type { Metadata } from "next";
import Link from "next/link";
import InstallGuide from "@/components/install/InstallGuide";

export const metadata: Metadata = {
  title: "Usar como App — Inverza",
  description: "Cómo instalar Inverza en tu iPhone o Android, con video paso a paso.",
};

// Misma guía que /usar-como-app, pero sin iniciar sesión (se enlaza desde el login y la portada).
export default function InstalarPage() {
  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 px-4 sm:px-6 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="space-y-1">
          <Link href="/" className="text-blue-600 dark:text-blue-400 text-sm font-medium">
            ← Volver a Inverza
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white pt-2">Usar como App</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Instala Inverza en tu teléfono para abrirla desde un ícono, a pantalla completa y sin internet.
          </p>
        </header>
        <InstallGuide />
      </div>
    </main>
  );
}
