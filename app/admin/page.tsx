import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/monitoring/admin";
import { ERROR_LOG_RETENTION_DAYS } from "@/lib/monitoring/log-error";
import { getAdminStats } from "@/lib/monitoring/stats";
import AutoRefresh from "./AutoRefresh";

export const metadata: Metadata = { title: "Panel de control — Inverza", robots: { index: false } };
export const dynamic = "force-dynamic";

function Stat({ label, value, tone = "slate" }: { label: string; value: string | number; tone?: "slate" | "red" | "green" }) {
  const color = { slate: "text-slate-900 dark:text-white", red: "text-red-600 dark:text-red-400", green: "text-emerald-600 dark:text-emerald-400" }[tone];
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

const fmt = (d: Date) =>
  d.toLocaleString("es-PA", { timeZone: "America/Panama", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default async function AdminPage() {
  // Quien no es admin ve un 404: no revelamos que el panel existe.
  if (!(await getAdminSession())) notFound();

  const {
    dbOk, dbMs, users, users24h, users7d, tx24h, errors24h, errors7d, recent, groups,
    active7, active30, signups30, activated30, sources, feedback, retention, signupsByDay,
  } = await getAdminStats();
  const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : "—");
  const KIND_LABEL: Record<string, string> = { problema: "Problema", idea: "Idea", otro: "Otro" };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-900 px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Panel de control</h1>
            <p className="text-sm text-slate-500">Errores de los últimos {ERROR_LOG_RETENTION_DAYS} días · hora de Panamá</p>
          </div>
          <AutoRefresh />
        </header>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Base de datos" value={dbOk ? `OK · ${dbMs} ms` : "SIN RESPUESTA"} tone={dbOk ? "green" : "red"} />
          <Stat label="Errores 24 h" value={errors24h} tone={errors24h > 0 ? "red" : "green"} />
          <Stat label="Errores 7 días" value={errors7d} tone={errors7d > 0 ? "red" : "green"} />
          <Stat label="Movimientos 24 h" value={tx24h} />
          <Stat label="Usuarios" value={users} />
          <Stat label="Registros 24 h" value={users24h} />
          <Stat label="Registros 7 días" value={users7d} />
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">Uso de la app</h2>
          <p className="text-sm text-slate-500 mb-3">
            Visitas, países y de dónde llega la gente: panel de Cloudflare → Web Analytics → inverza.dev.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Activos 7 días" value={active7} />
            <Stat label="Activos 30 días" value={active30} />
            <Stat label={`Activación (${activated30}/${signups30})`} value={pct(activated30, signups30)} />
            <Stat label={`Vuelven la 2.ª semana (${retention.returned}/${retention.total})`} value={pct(retention.returned, retention.total)} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Activos: anotaron algo en ese período. Activación: de los registrados en 30 días, cuántos anotaron al menos un
            movimiento. Vuelven: de los registrados hace 14 a 60 días, cuántos anotaron algo una semana o más después.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">Registros por día (14 días)</h2>
          <p className="text-sm text-slate-500 mb-3">
            Cuentas creadas cada día (hora de Panamá), cuántas anotaron algo y de qué enlace llegaron. Compáralo con las
            visitas del mismo día en Cloudflare para ver la conversión real.
          </p>
          {signupsByDay.length === 0 ? (
            <p className="text-sm text-slate-500">Sin registros en 14 días.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="p-3">Día</th>
                    <th className="p-3 text-right">Registros</th>
                    <th className="p-3 text-right">Anotaron algo</th>
                    <th className="p-3">Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {signupsByDay.map((d) => (
                    <tr key={d.day}>
                      <td className="p-3 font-mono whitespace-nowrap text-slate-800 dark:text-slate-100">{d.day}</td>
                      <td className="p-3 text-right font-semibold text-slate-900 dark:text-white">{d.total}</td>
                      <td className="p-3 text-right text-slate-700 dark:text-slate-200">
                        {d.activated} <span className="text-slate-400">({pct(d.activated, d.total)})</span>
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">
                        {d.sources.map((s) => `${s.source} ${s.count}`).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">De dónde llegan (registros, 30 días)</h2>
            <p className="text-sm text-slate-500 mb-3">
              Usa enlaces como <span className="font-mono">inverza.dev/?ref=tiktok-video1</span> en cada publicación.
            </p>
            {sources.length === 0 ? (
              <p className="text-sm text-slate-500">Sin registros en 30 días.</p>
            ) : (
              <ul className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
                {sources.map((src) => (
                  <li key={src.signupSource ?? "-"} className="p-3 flex justify-between gap-3 text-sm">
                    <span className={src.signupSource ? "font-mono text-slate-800 dark:text-slate-100" : "text-slate-500"}>
                      {src.signupSource ?? "Sin enlace (directo)"}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">{src._count._all}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Comentarios recientes</h2>
            {feedback.length === 0 ? (
              <p className="text-sm text-slate-500">Todavía no hay comentarios.</p>
            ) : (
              <ul className="space-y-2 max-h-[28rem] overflow-auto">
                {feedback.map((f) => (
                  <li key={f.id} className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3">
                    <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700 dark:text-blue-300">{KIND_LABEL[f.kind] ?? f.kind}</span>
                      <span>{fmt(f.createdAt)}</span>
                      {f.page && <span className="font-mono">{f.page}</span>}
                      <span>usuario …{f.userId.slice(-6)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">{f.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Errores más repetidos (7 días)</h2>
          {groups.length === 0 ? (
            <p className="text-sm text-slate-500">Sin errores. 🎉</p>
          ) : (
            <ul className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
              {groups.map((g) => (
                <li key={g.message} className="p-3 flex gap-3 items-start">
                  <span className="shrink-0 min-w-10 text-center rounded-lg bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 text-sm font-bold px-2 py-0.5">
                    {g._count._all}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 dark:text-slate-100 break-words">{g.message}</p>
                    {g._max.createdAt && <p className="text-xs text-slate-500">Última vez: {fmt(g._max.createdAt)}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Últimos 50 errores</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">Nada por aquí.</p>
          ) : (
            <ul className="space-y-2">
              {recent.map((e) => (
                <li key={e.id} className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3">
                  <details>
                    <summary className="cursor-pointer list-none">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 items-center text-xs text-slate-500">
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${e.source === "server" ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"}`}>
                          {e.source === "server" ? "Servidor" : "Navegador"}
                        </span>
                        <span>{fmt(e.createdAt)}</span>
                        {e.path && <span className="font-mono">{e.path}</span>}
                        {e.userId && <span title="Usuario afectado">usuario …{e.userId.slice(-6)}</span>}
                      </div>
                      <p className="mt-1 text-sm text-slate-800 dark:text-slate-100 break-words">{e.message}</p>
                    </summary>
                    {(e.stack || e.digest) && (
                      <pre className="mt-2 text-xs whitespace-pre-wrap break-all bg-slate-100 dark:bg-slate-900 rounded-lg p-2 text-slate-600 dark:text-slate-300 max-h-80 overflow-auto">
                        {e.digest ? `digest: ${e.digest}\n` : ""}
                        {e.stack}
                      </pre>
                    )}
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
