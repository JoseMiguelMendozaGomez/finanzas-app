import Link from "next/link";
import { LogoLockup, ThemedLockup } from "@/components/brand/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";

/** onDark: para encabezados de fondo oscuro (portada y precios). */
export default function Navbar({ onDark = false }: { onDark?: boolean }) {
  const link = onDark
    ? "text-white/80 hover:text-white"
    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white";
  return (
    <header className="absolute top-0 left-0 right-0 z-50 px-4 sm:px-6 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center min-w-0 hover:opacity-90 transition-opacity" aria-label="Inverza — inicio">
          {onDark ? <LogoLockup variant="dark" className="h-9 sm:h-10 w-auto" /> : <ThemedLockup className="h-9 sm:h-10 w-auto" />}
        </Link>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <ThemeToggle
            className={`max-sm:hidden ${
              onDark ? "text-white/80! hover:text-white! hover:bg-white/10! dark:text-white/80! dark:hover:bg-white/10!" : ""
            }`}
          />
          <Link href="/precios" className={`max-sm:hidden px-3 py-2 text-sm font-medium ${link}`}>
            Precios
          </Link>
          <Link href="/login" className={`px-3 py-2 text-sm font-semibold ${link}`}>
            Entrar
          </Link>
          <Link
            href="/registro"
            data-cta="navbar"
            className="rounded-xl bg-accent-400 px-3.5 py-2 text-sm font-bold text-slate-950 shadow-md shadow-accent-500/20 transition hover:bg-accent-300 sm:px-4"
          >
            Empezar gratis
          </Link>
        </div>
      </nav>
    </header>
  );
}
