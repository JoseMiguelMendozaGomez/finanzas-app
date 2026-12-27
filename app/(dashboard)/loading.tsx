/** Se muestra al instante al cambiar de sección, mientras el servidor prepara la página. */
export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Cargando">
      <div className="space-y-2">
        <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-7 w-56 rounded bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
