import Link from "next/link";
import { LogoLockup } from "@/components/brand/Logo";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-slate-400 dark:text-slate-500 py-10 px-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Logo / Nombre */}
        <LogoLockup variant="dark" className="h-9 w-auto" />

        {/* Centro */}
        <p className="text-sm text-center">
          <Link href="/precios" className="underline hover:text-white">
            Precios
          </Link>{" "}
          ·{" "}
          <Link href="/terminos" className="underline hover:text-white">
            Términos
          </Link>{" "}
          ·{" "}
          <Link href="/privacidad" className="underline hover:text-white">
            Privacidad
          </Link>{" "}
          ·{" "}
          <Link href="/reembolsos" className="underline hover:text-white">
            Reembolsos
          </Link>{" "}
          ·{" "}
          <Link href="/seguridad" className="underline hover:text-white">
            Seguridad
          </Link>{" "}
          ·{" "}
          <Link href="/instalar" className="underline hover:text-white">
            Usar como App
          </Link>
        </p>

        {/* Año */}
        <p className="text-sm">© {currentYear}</p>
      </div>
      <p className="max-w-6xl mx-auto mt-6 text-xs text-center text-slate-500">
        Inverza es una herramienta para organizar tus finanzas personales. No es un banco ni ofrece asesoría
        financiera, legal ni fiscal.
      </p>
    </footer>
  );
}
