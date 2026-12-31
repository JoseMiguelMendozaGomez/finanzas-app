import Link from "next/link";
import AppLogo from "@/components/ui/AppLogo";
import BackLink from "@/components/ui/BackLink";
import { LogoLockup } from "@/components/brand/Logo";
import { Icon } from "@/components/landing/v2/icons";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";

interface AuthLayoutProps {
  children: React.ReactNode;
  /** Título principal (h1) */
  title: string;
  /** Subtítulo descriptivo */
  subtitle: string;
  /** Etiqueta arriba del título (p. ej. la prueba gratis en el registro). */
  badge?: string;
}

const PERKS = [
  `${FREE_TRIAL_DAYS} días con todo incluido, sin tarjeta`,
  "Anotas un gasto en 3 segundos",
  "No pedimos la clave de tu banco",
  "Funciona sin internet y se instala como app",
] as const;

/**
 * Wrapper compartido para las páginas de autenticación. En pantallas grandes, a la izquierda
 * un panel ciruela con lo que obtienes; en el celular, solo el formulario (sin distraer).
 */
export default function AuthLayout({ children, title, subtitle, badge }: AuthLayoutProps) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden overflow-hidden bg-blue-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(110%_70%_at_20%_0%,var(--color-blue-700)_0%,var(--color-blue-950)_60%)]" aria-hidden="true" />
        <div className="absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-accent-500/30 blur-[100px]" aria-hidden="true" />
        <Link href="/" aria-label="Inverza — inicio" className="relative inline-flex">
          <LogoLockup variant="dark" className="h-11 w-auto" />
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
            Que la quincena <span className="text-accent-300">te alcance.</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-lg text-blue-100">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-accent-400 text-slate-950">
                  <Icon name="check" className="h-4 w-4" strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-blue-200/70">Tus datos son tuyos: no los vendemos y los borras cuando quieras.</p>
      </aside>

      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-blue-100 px-5 py-12 sm:px-6 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950 lg:bg-none lg:bg-slate-50 dark:lg:bg-slate-950">
        <div className="pointer-events-none absolute -right-40 top-1/4 h-96 w-96 rounded-full bg-accent-400/20 blur-3xl lg:hidden" aria-hidden="true" />
        <div className="relative z-10 w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="lg:hidden">
              <AppLogo href="/" size="md" />
            </div>
            {badge && (
              <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-accent-100 px-3 py-1 text-xs font-bold tracking-wide text-accent-800 lg:mt-0 dark:bg-accent-500/15 dark:text-accent-200">
                <Icon name="gift" className="h-3.5 w-3.5" strokeWidth={2} />
                {badge}
              </p>
            )}
            <h1 className={`${badge ? "mt-3" : "mt-6 lg:mt-0"} text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50`}>
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{subtitle}</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white/90 p-7 shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-8 dark:border-slate-700 dark:bg-slate-800/80">
            {children}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <Link href="/instalar" className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
              Usar Inverza como app en tu teléfono
            </Link>
            <BackLink href="/" label="Volver al inicio" />
          </div>
        </div>
      </div>
    </div>
  );
}
