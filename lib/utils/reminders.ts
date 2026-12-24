/** Etiqueta y colores del vencimiento de un recordatorio ("Vence en 2 días", "Vencido"…). */
import type { DayParts } from "@/lib/utils/timezone";

/** `today`: hoy en la zona horaria de la persona (las fechas de vencimiento son medianoche UTC). */
export function dueDateStatus(dueDate: Date, status: string, today: DayParts) {
  if (status === "PAID") return { label: "Pagado", tone: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10" };
  const due = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const diffDays = Math.round((due - Date.UTC(today.year, today.month, today.day)) / 86400000);
  if (diffDays < 0) return { label: "Vencido", tone: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10" };
  if (diffDays === 0) return { label: "Vence hoy", tone: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10" };
  if (diffDays <= 7) return { label: `Vence en ${diffDays} día${diffDays === 1 ? "" : "s"}`, tone: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10" };
  return { label: "Pendiente", tone: "text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700" };
}
