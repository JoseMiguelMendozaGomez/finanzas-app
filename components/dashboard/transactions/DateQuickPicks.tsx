"use client";

import { localDateInput } from "@/lib/utils/dates";

const PICKS = [
  { label: "Hoy", daysAgo: 0 },
  { label: "Ayer", daysAgo: 1 },
  { label: "Hace 2 días", daysAgo: 2 },
];

/** Atajos de fecha bajo el campo de fecha. */
export default function DateQuickPicks({ value, onPick }: { value: string; onPick: (date: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {PICKS.map((p) => {
        const date = localDateInput(p.daysAgo);
        const active = value === date;
        return (
          <button
            key={p.label}
            type="button"
            onClick={() => onPick(date)}
            aria-pressed={active}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
              active
                ? "bg-blue-50 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-400"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
