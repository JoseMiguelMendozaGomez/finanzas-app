import { DOLLAR_PATH, WORDMARK_PATH } from "./paths";

/**
 * Logo de Inverza (diseño del usuario, ver public/brand/). Dos juegos de colores:
 * "light" sobre fondos claros y "dark" sobre fondos oscuros.
 */
export const BRAND_COLORS = {
  light: { back: "#ebabdc", card: "#a04c90", line: "#fde5f6", coin: "#df8a63", ring: "#f5b092", sign: "#53204a", word: "#53204a" },
  dark: { back: "#853a77", card: "#d384c2", line: "#381131", coin: "#f5b092", ring: "#df8a63", sign: "#381131", word: "#fff8fc" },
} as const;

type Variant = keyof typeof BRAND_COLORS;

/** Símbolo (tarjeta + moneda) en coordenadas 0–100. Sirve dentro de cualquier <svg>. */
export function MarkShapes({ variant }: { variant: Variant }) {
  const c = BRAND_COLORS[variant];
  return (
    <>
      <rect x="35" y="42" width="30" height="52" rx="7" fill={c.back} transform="rotate(12 50 68)" />
      <rect x="35" y="42" width="30" height="52" rx="7" fill={c.card} />
      <rect x="39.5" y="46.5" width="21" height="43" rx="4" fill="none" stroke={c.line} strokeWidth="1.8" />
      <circle cx="50" cy="68" r="7" fill={c.line} />
      <circle cx="50" cy="20" r="16" fill={c.coin} />
      <circle cx="50" cy="20" r="11.5" fill="none" stroke={c.ring} strokeWidth="2.4" />
      <path d={DOLLAR_PATH} fill={c.sign} />
    </>
  );
}

/** Solo el símbolo. Caja ajustada al dibujo (≈ 0.45 : 1). */
export function LogoMark({ variant = "light", className }: { variant?: Variant; className?: string }) {
  return (
    <svg viewBox="28 2 44 97" className={className} aria-hidden="true">
      <MarkShapes variant={variant} />
    </svg>
  );
}

/** Símbolo + "Inverza", con la misma composición que el archivo original. */
export function LogoLockup({ variant = "light", className, title = "Inverza" }: { variant?: Variant; className?: string; title?: string }) {
  return (
    <svg viewBox="170 106 420 148" className={className} role="img" aria-label={title}>
      <g transform="translate(130 105) scale(1.5)">
        <MarkShapes variant={variant} />
      </g>
      <path d={WORDMARK_PATH} fill={BRAND_COLORS[variant].word} />
    </svg>
  );
}

/** Versión que cambia sola con el modo oscuro de la app. */
export function ThemedLockup({ className }: { className?: string }) {
  return (
    <>
      <LogoLockup variant="light" className={`${className ?? ""} dark:hidden`} />
      <LogoLockup variant="dark" className={`${className ?? ""} hidden dark:block`} />
    </>
  );
}
