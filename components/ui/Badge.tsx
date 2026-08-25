// ─── Tipos ────────────────────────────────────────────────────────────────────

export type BadgeVariant = "solid" | "soft" | "outline";
export type BadgeColor =
  | "blue"
  | "emerald"
  | "red"
  | "violet"
  | "amber"
  | "slate";
export type BadgeSize = "sm" | "md";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  color?: BadgeColor;
  size?: BadgeSize;
  /** Punto de estado pulsante a la izquierda */
  dot?: boolean;
  /** Activa la animación pulse en el dot */
  pulse?: boolean;
  className?: string;
}

// ─── Tokens de estilo ─────────────────────────────────────────────────────────

type ColorMap = Record<BadgeVariant, string>;

const colorClasses: Record<BadgeColor, ColorMap> = {
  blue: {
    solid:   "bg-blue-600   text-white",
    soft:    "bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-500/20",
    outline: "border border-blue-500 text-blue-600 dark:text-blue-400 bg-transparent",
  },
  emerald: {
    solid:   "bg-emerald-600 text-white",
    soft:    "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-500/20",
    outline: "border border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-transparent",
  },
  red: {
    solid:   "bg-red-600  text-white",
    soft:    "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-500/20",
    outline: "border border-red-500 text-red-600 dark:text-red-400 bg-transparent",
  },
  violet: {
    solid:   "bg-violet-600 text-white",
    soft:    "bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-100 dark:border-violet-500/20",
    outline: "border border-violet-500 text-violet-600 dark:text-violet-400 bg-transparent",
  },
  amber: {
    solid:   "bg-amber-500 text-white",
    soft:    "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-500/20",
    outline: "border border-amber-500 text-amber-600 dark:text-amber-400 bg-transparent",
  },
  slate: {
    solid:   "bg-slate-600 text-white",
    soft:    "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
    outline: "border border-slate-400 text-slate-600 dark:text-slate-400 bg-transparent",
  },
};

const dotColorClasses: Record<BadgeColor, string> = {
  blue:    "bg-blue-500",
  emerald: "bg-emerald-500",
  red:     "bg-red-500",
  violet:  "bg-violet-500",
  amber:   "bg-amber-500",
  slate:   "bg-slate-500",
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2   py-0.5 text-xs",
  md: "px-2.5 py-1   text-xs",
};

// ─── Componente ───────────────────────────────────────────────────────────────

export default function Badge({
  children,
  variant = "soft",
  color = "blue",
  size = "md",
  dot = false,
  pulse = false,
  className = "",
}: BadgeProps) {
  const classes = [
    "inline-flex items-center gap-1.5 rounded-full font-medium",
    colorClasses[color][variant],
    sizeClasses[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      {dot && (
        <span
          className={[
            "w-1.5 h-1.5 rounded-full shrink-0",
            dotColorClasses[color],
            pulse ? "animate-pulse" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
