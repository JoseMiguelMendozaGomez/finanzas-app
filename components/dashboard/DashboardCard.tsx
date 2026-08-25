type CardColor = "emerald" | "red" | "blue" | "violet";

interface DashboardCardProps {
  title: string;
  description: string;
  value: string;
  icon: React.ReactNode;
  color: CardColor;
  /** Si se pasa, la card se vuelve clickeable y oculta el badge "Próximamente" */
  onClick?: () => void;
}

const colorMap: Record<CardColor, { icon: string; badge: string; value: string }> = {
  emerald: {
    icon: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20",
    value: "text-emerald-600 dark:text-emerald-400",
  },
  red: {
    icon: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400",
    badge: "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-100 dark:border-red-500/20",
    value: "text-red-600 dark:text-red-400",
  },
  blue: {
    icon: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400",
    badge: "bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-500/20",
    value: "text-blue-600 dark:text-blue-400",
  },
  violet: {
    icon: "bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400",
    badge: "bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-100 dark:border-violet-500/20",
    value: "text-violet-600 dark:text-violet-400",
  },
};

export default function DashboardCard({
  title,
  description,
  value,
  icon,
  color,
  onClick,
}: DashboardCardProps) {
  const c = colorMap[color];
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 flex flex-col gap-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 text-left w-full ${
        onClick
          ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          : ""
      }`}
    >
      {/* Cabecera: ícono + badge "Próximamente" */}
      <div className="flex items-start justify-between">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${c.icon}`}
        >
          {icon}
        </div>
        {!onClick && (
          <span
            className={`text-xs font-medium px-2.5 py-1 rounded-full border ${c.badge}`}
          >
            Próximamente
          </span>
        )}
      </div>

      {/* Valor */}
      <div>
        <p className={`text-2xl font-bold ${c.value}`}>{value}</p>
        <p className="text-slate-800 dark:text-slate-100 font-semibold mt-1">{title}</p>
      </div>

      {/* Descripción */}
      <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">{description}</p>
    </Tag>
  );
}
