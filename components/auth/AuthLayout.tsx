import Link from "next/link";
import AppLogo from "@/components/ui/AppLogo";
import BackLink from "@/components/ui/BackLink";

interface AuthLayoutProps {
  children: React.ReactNode;
  /** Título principal (h1) */
  title: string;
  /** Subtítulo descriptivo */
  subtitle: string;
}

/**
 * Wrapper compartido para todas las páginas de autenticación.
 * Mantiene el mismo gradiente y decoración del Hero de la landing.
 */
export default function AuthLayout({
  children,
  title,
  subtitle,
}: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-blue-100 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950 flex items-center justify-center px-6 py-12 overflow-hidden">
      {/* Círculos decorativos — misma estética que el Hero */}
      <div className="absolute top-1/3 -left-40 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/3 -right-40 w-96 h-96 bg-accent-400/20 rounded-full blur-3xl pointer-events-none" />

      {/* Patrón de puntos sutil */}
      <div
        className="absolute inset-0 opacity-30 dark:opacity-20 pointer-events-none bg-dots"
      />

      <div className="relative z-10 w-full max-w-md">
        {/* Cabecera: logo + título */}
        <div className="text-center mb-8">
          <AppLogo href="/" size="md" />
          <h1 className="mt-6 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            {title}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Contenido del formulario */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-2xl p-8 shadow-xl shadow-slate-900/5">
          {children}
        </div>

        {/* Enlace volver al inicio */}
        <div className="mt-6 flex flex-col items-center gap-3 text-center">
          <Link href="/instalar" className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
            Usar Inverza como app en tu teléfono
          </Link>
          <BackLink href="/" label="Volver al inicio" />
        </div>
      </div>
    </div>
  );
}
