"use client";

import { cloneElement, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import Link from "next/link";
import type { DayParts } from "@/lib/utils/timezone";
import { PageHeader, CategoryIcon } from "@/components/ui";
import { MONTH_NAMES, addMonths } from "@/lib/utils/dates";
import {
  compareBreakdowns,
  computeCategoryBreakdown,
  computeMonthlyTrend,
  computeReportSummary,
  monthExportRows,
} from "@/features/reports/aggregate";
import { monthToDate, percentChange } from "@/features/dashboard/overview";
import { toCsv, downloadCsv } from "@/lib/export/csv";
import { downloadNodeAsPdf } from "@/lib/export/pdf";
import type { getAllTransactions } from "@/features/transactions/queries";
import type { CategoryIconName } from "@/features/transactions/default-categories";
import { CATEGORY_COLORS } from "@/lib/theme/palette";
import { formatMoney } from "@/lib/format";
import { sumMoney } from "@/lib/money";

interface ReportsViewProps {
  transactions: Awaited<ReturnType<typeof getAllTransactions>>;
  /** Hoy en la zona horaria de la persona (lo calcula el servidor). */
  today: DayParts;
}

const FALLBACK_PALETTE = CATEGORY_COLORS;

export default function ReportsView({ transactions, today }: ReportsViewProps) {
  const [{ year, month }, setCursor] = useState({
    year: today.year,
    month: today.month,
  });
  const [breakdownType, setBreakdownType] = useState<"EXPENSE" | "INCOME">(
    "EXPENSE"
  );

  // Al imprimir, el navegador cambia el tamaño de la página y los gráficos se
  // vuelven a animar: el PDF los capturaría a medio dibujar. Se apaga la
  // animación antes de imprimir (también con Ctrl+P) y se vuelve a encender después.
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  function goToMonth(delta: number) {
    setCursor((c) => addMonths(c.year, c.month, delta));
  }

  const summary = useMemo(
    () => computeReportSummary(transactions, year, month),
    [transactions, year, month]
  );

  const breakdown = useMemo(
    () => computeCategoryBreakdown(transactions, breakdownType, year, month),
    [transactions, breakdownType, year, month]
  );

  const trend = useMemo(
    () => computeMonthlyTrend(transactions, year, month, 6),
    [transactions, year, month]
  );

  const breakdownTotal = sumMoney(breakdown.map((c) => c.total));

  // ── Comparación con el mes anterior ──
  const prev = addMonths(year, month, -1);
  const prevName = MONTH_NAMES[prev.month].toLowerCase();
  const isCurrentMonth = year === today.year && month === today.month;
  // Mes en curso: se compara hasta el mismo día del mes pasado (si no, siempre "gastas menos").
  const comparison = useMemo(() => {
    if (isCurrentMonth) {
      const day = today.day;
      return { cur: monthToDate(transactions, year, month, day), prev: monthToDate(transactions, prev.year, prev.month, day) };
    }
    const p = computeReportSummary(transactions, prev.year, prev.month);
    return { cur: { income: summary.income, expense: summary.expense }, prev: { income: p.income, expense: p.expense } };
  }, [transactions, year, month, prev.year, prev.month, isCurrentMonth, summary]);
  const compareLabel = isCurrentMonth ? `vs ${prevName} a esta fecha` : `vs ${prevName}`;

  const changes = useMemo(
    () =>
      compareBreakdowns(
        computeCategoryBreakdown(transactions, breakdownType, year, month),
        computeCategoryBreakdown(transactions, breakdownType, prev.year, prev.month)
      ),
    [transactions, breakdownType, year, month, prev.year, prev.month]
  );
  const changeById = new Map(changes.map((c) => [c.categoryId, c]));

  const expenseChanges = useMemo(
    () =>
      compareBreakdowns(
        computeCategoryBreakdown(transactions, "EXPENSE", year, month),
        computeCategoryBreakdown(transactions, "EXPENSE", prev.year, prev.month)
      ).sort((a, b) => b.diff - a.diff),
    [transactions, year, month, prev.year, prev.month]
  );
  const biggestUp = expenseChanges[0]?.diff > 0.5 ? expenseChanges[0] : null;
  const lastChange = expenseChanges[expenseChanges.length - 1];
  const biggestDown = lastChange && lastChange.diff < -0.5 ? lastChange : null;

  // ── Exportar ──
  const CSV_HEADER = ["Fecha", "Tipo", "Categoría", "Descripción", "Monto", "Recurrente"];
  function exportMonth() {
    const rows = monthExportRows(transactions, year, month).map((r) => [r.date, r.type, r.category, r.description, r.amount, r.recurring]);
    downloadCsv(`inverza-${year}-${String(month + 1).padStart(2, "0")}.csv`, toCsv([CSV_HEADER, ...rows]));
  }
  function exportAll() {
    const rows = [...transactions]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((t) => [
        new Date(t.date).toISOString().slice(0, 10),
        t.type === "INCOME" ? "Ingreso" : "Gasto",
        t.category.name,
        t.description ?? "",
        t.amount.toFixed(2),
        t.isRecurring ? "Sí" : "No",
      ]);
    downloadCsv("inverza-historial.csv", toCsv([CSV_HEADER, ...rows]));
  }

  // ── PDF descargable ──
  // Mientras se genera: ancho fijo, gráficos de tamaño fijo y sin animación,
  // tapado por un aviso para que no se vea el cambio de tema y de tamaño.
  const reportRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  async function exportPdf() {
    const node = reportRef.current;
    if (!node || exporting) return;
    setPdfError(null);
    flushSync(() => {
      setExporting(true);
      setPrinting(true);
    });
    try {
      await new Promise((r) => setTimeout(r, 350));
      const generated = new Date().toLocaleDateString("es-PA", { day: "numeric", month: "long", year: "numeric" });
      await downloadNodeAsPdf(node, {
        fileName: `inverza-reporte-${year}-${String(month + 1).padStart(2, "0")}.pdf`,
        title: `Reporte de ${MONTH_NAMES[month].toLowerCase()} ${year}`,
        subtitle: `Generado el ${generated}`,
      });
    } catch (err) {
      console.error(err);
      setPdfError("No se pudo generar el PDF. Intenta de nuevo.");
    } finally {
      setExporting(false);
      setPrinting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reportes"
        description="Gráficos para entender en qué gastas y de dónde vienen tus ingresos."
      />

      {/* Exportar (no se imprime) */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={exportMonth} className={exportBtn}>
          <DownloadIcon /> CSV de {MONTH_NAMES[month].toLowerCase()}
        </button>
        <button type="button" onClick={exportAll} className={exportBtn}>
          <DownloadIcon /> Todo el historial (CSV)
        </button>
        <button type="button" onClick={exportPdf} disabled={exporting} className={exportBtn}>
          <DownloadIcon /> {exporting ? "Generando PDF..." : `PDF de ${MONTH_NAMES[month].toLowerCase()}`}
        </button>
        <Link href="/importar" className={exportBtn}>
          Importar CSV del banco
        </Link>
      </div>
      {pdfError && (
        <p className="text-sm text-red-600 dark:text-red-400 -mt-3" role="alert">
          {pdfError}
        </p>
      )}
      {exporting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/95 dark:bg-slate-900/95 print:hidden" role="status">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Generando tu PDF...</p>
        </div>
      )}

      {/* Selector de mes */}
      <div className="flex items-center justify-center gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm px-4 py-3">
        <button
          type="button"
          onClick={() => goToMonth(-1)}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label="Mes anterior"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 min-w-[9rem] text-center">
          {MONTH_NAMES[month]} {year}
        </p>
        <button
          type="button"
          onClick={() => goToMonth(1)}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label="Mes siguiente"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Contenido del reporte: esto es lo que va al PDF */}
      <div ref={reportRef} className="space-y-6" style={exporting ? { width: 800 } : undefined}>
      {/* Resumen del mes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
            Ingresos
          </p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            <span className="money">{formatMoney(summary.income)}</span>
          </p>
          <ChangeLine pct={percentChange(comparison.cur.income, comparison.prev.income)} label={compareLabel} goodWhenUp />
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
            Gastos
          </p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400">
            <span className="money">{formatMoney(summary.expense)}</span>
          </p>
          <ChangeLine pct={percentChange(comparison.cur.expense, comparison.prev.expense)} label={compareLabel} />
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
            Balance
          </p>
          <p
            className={`text-2xl font-bold ${
              summary.balance >= 0 ? "text-slate-900 dark:text-slate-50" : "text-red-600 dark:text-red-400"
            }`}
          >
            <span className="money">{formatMoney(summary.balance)}</span>
          </p>
        </div>
      </div>

      {/* Lo que cambió frente al mes anterior */}
      {(biggestUp || biggestDown) && (
        <div className="rounded-2xl border border-blue-100 dark:border-blue-500/20 bg-blue-50/60 dark:bg-blue-500/10 px-5 py-4 text-sm text-slate-700 dark:text-slate-200">
          <p className="font-semibold text-slate-900 dark:text-slate-50 mb-1">Frente a {prevName}</p>
          <ul className="space-y-0.5">
            {biggestUp && (
              <li>
                Gastaste <b className="text-red-600 dark:text-red-400"><span className="money">{formatMoney(biggestUp.diff)}</span> más</b> en {biggestUp.name}.
              </li>
            )}
            {biggestDown && (
              <li>
                Gastaste <b className="text-emerald-600 dark:text-emerald-400"><span className="money">{formatMoney(-biggestDown.diff)}</span> menos</b> en {biggestDown.name}.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Desglose por categoría */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
            Desglose por categoría
          </h2>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setBreakdownType("EXPENSE")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                breakdownType === "EXPENSE"
                  ? "bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Gastos
            </button>
            <button
              type="button"
              onClick={() => setBreakdownType("INCOME")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                breakdownType === "INCOME"
                  ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Ingresos
            </button>
          </div>
        </div>

        {breakdown.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No hay {breakdownType === "EXPENSE" ? "gastos" : "ingresos"}{" "}
            registrados en {MONTH_NAMES[month]} {year}.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="h-64">
              <ChartFrame printing={printing} printWidth={300} printHeight={256}>
                <PieChart>
                  <Pie
                    isAnimationActive={!printing}
                    data={breakdown}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {breakdown.map((entry, i) => (
                      <Cell
                        key={entry.categoryId}
                        fill={entry.color || FALLBACK_PALETTE[i % FALLBACK_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => `${formatMoney(Number(value))}`}
                  />
                </PieChart>
              </ChartFrame>
            </div>
            <ul className="space-y-2.5">
              {breakdown.map((c, i) => {
                const pct = breakdownTotal > 0 ? (c.total / breakdownTotal) * 100 : 0;
                const color = c.color || FALLBACK_PALETTE[i % FALLBACK_PALETTE.length];
                return (
                  <li key={c.categoryId} className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${color}1a`, color }}
                    >
                      <CategoryIcon
                        name={(c.icon as CategoryIconName) ?? "other"}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
                          {c.name}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 shrink-0">
                          <span className="money">{formatMoney(c.total)}</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                      <CategoryDiff change={changeById.get(c.categoryId)} prevName={prevName} expense={breakdownType === "EXPENSE"} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Tendencia mensual */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-5">
          Tendencia — últimos 6 meses
        </h2>
        <div className="h-72">
          <ChartFrame printing={printing} printWidth={620} printHeight={288}>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value) => `${formatMoney(Number(value))}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={!printing} dataKey="income" name="Ingresos" fill="var(--color-emerald-600)" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={!printing} dataKey="expense" name="Gastos" fill="var(--color-red-500)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartFrame>
        </div>
      </div>
      </div>
    </div>
  );
}

const exportBtn =
  "inline-flex items-center gap-2 h-9 px-3.5 rounded-xl text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors";

function DownloadIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );
}

/** "↑ 12% vs noviembre": verde cuando el cambio es bueno (más ingreso o menos gasto). */
function ChangeLine({ pct, label, goodWhenUp = false }: { pct: number | null; label: string; goodWhenUp?: boolean }) {
  if (pct === null) return <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Sin datos para comparar</p>;
  if (Math.abs(pct) < 1) return <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Igual que el mes anterior</p>;
  const good = goodWhenUp ? pct > 0 : pct < 0;
  return (
    <p className={`text-xs font-medium mt-1 ${good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
      {pct > 0 ? "↑" : "↓"} {Math.abs(Math.round(pct))}% {label}
    </p>
  );
}

function CategoryDiff({
  change,
  prevName,
  expense,
}: {
  change: { diff: number; previous: number } | undefined;
  prevName: string;
  expense: boolean;
}) {
  if (!change || Math.abs(change.diff) < 0.5) return null;
  if (change.previous === 0) return <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Nuevo este mes</p>;
  const up = change.diff > 0;
  const good = expense ? !up : up;
  return (
    <p className={`text-[11px] mt-0.5 ${good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
      {up ? "↑" : "↓"} <span className="money">{formatMoney(Math.abs(change.diff))}</span> vs {prevName}
    </p>
  );
}

/**
 * En pantalla el gráfico se adapta al ancho (ResponsiveContainer). Al imprimir
 * usa un tamaño fijo que cabe en una hoja A4: el navegador no avisa a tiempo
 * del cambio de ancho y el gráfico saldría cortado.
 */
function ChartFrame({
  printing,
  printWidth,
  printHeight,
  children,
}: {
  printing: boolean;
  printWidth: number;
  printHeight: number;
  children: React.ReactElement<{ width?: number; height?: number }>;
}) {
  if (printing) return cloneElement(children, { width: printWidth, height: printHeight });
  return (
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  );
}
