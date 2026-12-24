"use client";

import { useState } from "react";
import type { AchievementsData } from "@/features/achievements/compute";

const ICONS: Record<string, string> = {
  first: "M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z",
  streak7: "M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z",
  streak30: "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008z",
  tx100: "M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z",
  budget: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  green: "M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941",
  goal: "M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 14.25a7.454 7.454 0 00.981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 007.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 002.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 012.916.52 6.003 6.003 0 01-5.395 4.972m0 0a6.726 6.726 0 01-2.749 1.35m0 0a6.772 6.772 0 01-3.044 0",
  wallets: "M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3",
};

/** Racha de días anotando y logros ganados. */
export default function AchievementsCard({ data }: { data: AchievementsData }) {
  const [selected, setSelected] = useState<string | null>(null);
  const earned = data.achievements.filter((a) => a.earned).length;
  const current = data.achievements.find((a) => a.id === selected);

  return (
    <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Tu racha</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {earned} de {data.achievements.length} logros
        </span>
      </div>

      <div className="flex items-center gap-4 mb-5">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${data.streak > 0 ? "bg-accent-50 dark:bg-accent-500/15 text-accent-600 dark:text-accent-400" : "bg-slate-100 dark:bg-slate-700 text-slate-400"}`}>
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={ICONS.streak7} />
          </svg>
        </div>
        <div>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            {data.streak} {data.streak === 1 ? "día" : "días"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {data.streak > 0 ? "seguidos anotando movimientos" : "Anota un movimiento hoy para empezar tu racha"}
            {data.bestStreak > data.streak ? ` · tu mejor racha: ${data.bestStreak}` : ""}
          </p>
        </div>
      </div>

      <ul className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {data.achievements.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => setSelected((s) => (s === a.id ? null : a.id))}
              aria-pressed={selected === a.id}
              aria-label={`${a.title}${a.earned ? " (ganado)" : ""}`}
              title={a.title}
              className={`w-full aspect-square rounded-xl flex items-center justify-center border transition-colors ${
                a.earned
                  ? "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400"
                  : "bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-700 text-slate-300 dark:text-slate-600"
              } ${selected === a.id ? "ring-2 ring-blue-500" : ""}`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={ICONS[a.id] ?? ICONS.first} />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 min-h-8">
        {current ? (
          <>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{current.title}:</span>{" "}
            {current.earned ? current.description : `${current.description} ${current.progress ?? ""}.`}
          </>
        ) : (
          "Toca un logro para ver qué hace falta."
        )}
      </p>
    </section>
  );
}
