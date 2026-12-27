import Link from "next/link";
import { ThemedLockup } from "@/components/brand/Logo";
import Button from "@/components/ui/Button";

export default function Navbar() {
  return (
    <header className="absolute top-0 left-0 right-0 z-50 px-4 sm:px-6 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        {/* Logo */}
        <Link href="/" className="flex items-center min-w-0 hover:opacity-90 transition-opacity" aria-label="Inverza — inicio">
          <ThemedLockup className="h-10 w-auto" />
        </Link>

        {/* Acciones */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Button href="/login" variant="outline" size="sm">
            Iniciar sesión
          </Button>
          <Button href="/registro" variant="primary" size="sm">
            Crear cuenta
          </Button>
        </div>
      </nav>
    </header>
  );
}
