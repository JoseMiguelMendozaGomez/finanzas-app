import type { BudgetProgressItem } from "@/features/budgets/progress";

const BAR_COLOR = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  over: "bg-red-500",
} as const;

/** Barra de progreso de un presupuesto: verde, ámbar desde el 80 %, roja al pasarse. */
export default function BudgetBar({ item }: { item: Pick<BudgetProgressItem, "pct" | "status" | "name"> }) {
  const width = Math.min(item.pct, 100);
  return (
    <div
      className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(item.pct)}
      aria-label={`${item.name}: ${Math.round(item.pct)} % del presupuesto`}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${BAR_COLOR[item.status]}`} style={{ width: `${width}%` }} />
    </div>
  );
}
