import Link from "next/link";
import { LogoLockup, ThemedLockup } from "@/components/brand/Logo";
import Button from "@/components/ui/Button";
import ThemeToggle from "@/components/ui/ThemeToggle";

/** onDark: para encabezados de fondo oscuro (portada v2). */
export default function Navbar({ onDark = false }: { onDark?: boolean }) {
  return (
    <header className="absolute top-0 left-0 right-0 z-50 px-4 sm:px-6 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        {/* Logo */}
        <Link href="/" className="flex items-center min-w-0 hover:opacity-90 transition-opacity" aria-label="Inverza — inicio">
          {onDark ? <LogoLockup variant="dark" className="h-10 w-auto" /> : <ThemedLockup className="h-10 w-auto" />}
        </Link>

        {/* Acciones */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggle
            className={
              onDark
                ? "text-white/80! hover:text-white! hover:bg-white/10! dark:text-white/80! dark:hover:bg-white/10!"
                : ""
            }
          />
          <Link
            href="/precios"
            className={`max-sm:hidden px-2 text-sm font-medium ${onDark ? "text-white/80 hover:text-white" : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"}`}
          >
            Precios
          </Link>
          <Button
            href="/login"
            variant="outline"
            size="sm"
            className={onDark ? "text-white! border-white/40! hover:bg-white/10!" : ""}
          >
            Iniciar sesión
          </Button>
          {/* En el celular los botones grandes de la portada ya invitan a crear cuenta: aquí solo "Iniciar sesión". */}
          <Button href="/registro" variant="primary" size="sm" className="max-sm:hidden">
            Crear cuenta
          </Button>
        </div>
      </nav>
    </header>
  );
}
