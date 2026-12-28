"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import {
  DATE_FORMAT_LABELS,
  detectDateFormat,
  detectDelimiter,
  duplicateKey,
  guessColumns,
  parseAmount,
  parseCsv,
  parseDate,
  readFileText,
  type DateFormat,
} from "@/features/import/parse";
import { importTransactionsAction, type ImportResult } from "@/features/import/actions";
import { matchRule, type RuleLite } from "@/features/rules/match";
import type { WalletLite } from "@/features/wallets/balances";
import { formatMoney } from "@/lib/format";
import { FALLBACK_CATEGORY, NEW_CATEGORY_PREFIX, suggestedCategoryNames } from "@/features/import/suggested";

/** El servidor acepta hasta 1000 por vez (features/import/actions.ts). */
const MAX_IMPORT_ROWS = 1000;

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE" };
type SignMode = "negative-expense" | "positive-expense" | "all-expense" | "all-income";

interface ImportViewProps {
  categories: Category[];
  wallets: WalletLite[];
  rules: (RuleLite & { categoryType: "INCOME" | "EXPENSE" })[];
  existingKeys: string[];
}

const SIGN_LABELS: Record<SignMode, string> = {
  "negative-expense": "Negativo = gasto, positivo = ingreso",
  "positive-expense": "Positivo = gasto, negativo = ingreso",
  "all-expense": "Todos son gastos",
  "all-income": "Todos son ingresos",
};

const card = "bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 sm:p-6";
const field =
  "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none";
const lbl = "text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block";

interface Mapping {
  date: number;
  description: number;
  amountMode: "single" | "split";
  amount: number;
  debit: number;
  credit: number;
}

/** Opciones de categoría: las propias y, aparte, las sugeridas que se crean al importar. */
function CategoryOptions({ own, suggested }: { own: Category[]; suggested: { id: string; name: string }[] }) {
  return (
    <>
      {own.map((c) => (
        <option key={c.id} value={c.id}>{c.name}</option>
      ))}
      {suggested.length > 0 && (
        <optgroup label="Nuevas (se crean al importar)">
          {suggested.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </optgroup>
      )}
    </>
  );
}

export default function ImportView({ categories, wallets, rules, existingKeys }: ImportViewProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [raw, setRaw] = useState<string[][]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Mapping>({ date: 0, description: 1, amountMode: "single", amount: 2, debit: -1, credit: -1 });
  const [signMode, setSignMode] = useState<SignMode>("negative-expense");
  const [dateFormat, setDateFormat] = useState<DateFormat>("DMY");
  const [walletId, setWalletId] = useState("");
  const expenseCats = categories.filter((c) => c.type === "EXPENSE");
  const incomeCats = categories.filter((c) => c.type === "INCOME");
  // Sugeridas que la cuenta aún no tiene: se crean al importar (features/import/suggested.ts).
  const suggestedFor = (type: "INCOME" | "EXPENSE", list: Category[]) => {
    const have = new Set(list.map((c) => c.name.toLowerCase()));
    return suggestedCategoryNames(type)
      .filter((n) => !have.has(n.toLowerCase()))
      .map((n) => ({ id: NEW_CATEGORY_PREFIX + n, name: n }));
  };
  const expenseNew = suggestedFor("EXPENSE", expenseCats);
  const incomeNew = suggestedFor("INCOME", incomeCats);
  const pickDefault = (list: Category[]) =>
    (list.find((c) => /otro/i.test(c.name)) ?? list[0])?.id ?? NEW_CATEGORY_PREFIX + FALLBACK_CATEGORY;
  const [defaultExpense, setDefaultExpense] = useState(pickDefault(expenseCats));
  const [defaultIncome, setDefaultIncome] = useState(pickDefault(incomeCats));
  const [overrides, setOverrides] = useState<Record<number, { include?: boolean; categoryId?: string }>>({});
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, startTransition] = useTransition();
  const existing = useMemo(() => new Set(existingKeys), [existingKeys]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // así se puede volver a elegir el mismo archivo
    setReadError(null);
    setResult(null);
    setOverrides({});
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setReadError("El archivo pesa más de 2 MB.");
      return;
    }
    if (/\.(xlsx?|ods)$/i.test(file.name)) {
      setReadError("Ese es un archivo de Excel. Ábrelo y usa Archivo → Guardar como → CSV, y súbelo de nuevo.");
      return;
    }
    const text = await readFileText(file);
    const rows = parseCsv(text, detectDelimiter(text));
    if (rows.length < 1 || rows[0].length < 2) {
      setReadError("No pudimos leer columnas en ese archivo. ¿Es un CSV?");
      return;
    }
    setFileName(file.name);
    setRaw(rows);
    // Encabezados: si la primera fila no tiene ninguna fecha, es encabezado.
    const header = !rows[0].some((c) => /^\d{1,4}[/\-.]\d{1,2}[/\-.]\d{1,4}/.test(c));
    setHasHeader(header);
    const g = header ? guessColumns(rows[0]) : { date: -1, description: -1, amount: -1, debit: -1, credit: -1 };
    const cols = rows[0].length;
    const split = g.amount < 0 && g.debit >= 0 && g.credit >= 0;
    const m: Mapping = {
      date: g.date >= 0 ? g.date : 0,
      description: g.description >= 0 ? g.description : Math.min(1, cols - 1),
      amountMode: split ? "split" : "single",
      amount: g.amount >= 0 ? g.amount : Math.min(2, cols - 1),
      debit: g.debit,
      credit: g.credit,
    };
    setMapping(m);
    const body = header ? rows.slice(1) : rows;
    setDateFormat(detectDateFormat(body.slice(0, 50).map((r) => r[m.date] ?? "")));
  }

  const header = hasHeader && raw.length ? raw[0] : (raw[0] ?? []).map((_, i) => `Columna ${i + 1}`);
  const body = hasHeader ? raw.slice(1) : raw;

  const preview = useMemo(() => {
    const seen = new Set<string>();
    return body.map((r, idx) => {
      const date = parseDate(r[mapping.date] ?? "", dateFormat);
      const description = (r[mapping.description] ?? "").slice(0, 200);
      let signed: number | null;
      if (mapping.amountMode === "split") {
        const debit = parseAmount(r[mapping.debit] ?? "");
        const credit = parseAmount(r[mapping.credit] ?? "");
        signed = debit ? -Math.abs(debit) : credit ? Math.abs(credit) : null;
      } else {
        const v = parseAmount(r[mapping.amount] ?? "");
        signed =
          v === null ? null
          : signMode === "all-expense" ? -Math.abs(v)
          : signMode === "all-income" ? Math.abs(v)
          : signMode === "positive-expense" ? -v
          : v;
      }
      const type: "INCOME" | "EXPENSE" = signed !== null && signed > 0 ? "INCOME" : "EXPENSE";
      const amount = signed === null ? 0 : Math.round(Math.abs(signed) * 100) / 100;
      const error = !date ? "Fecha no válida" : !amount ? "Monto no válido" : null;
      const key = date && amount ? duplicateKey(date, amount, type) : null;
      const duplicate = key ? existing.has(key) || seen.has(key) : false;
      if (key) seen.add(key);
      const rule = matchRule(description, rules.filter((x) => x.categoryType === type));
      const autoCategory = rule?.categoryId ?? (type === "EXPENSE" ? defaultExpense : defaultIncome);
      const o = overrides[idx] ?? {};
      const categoryId = o.categoryId ?? autoCategory;
      const include = !error && Boolean(categoryId) && (o.include ?? !duplicate);
      return { idx, date, description, amount, type, error, duplicate, categoryId, byRule: Boolean(rule) && !o.categoryId, include };
    });
  }, [body, mapping, dateFormat, signMode, existing, rules, defaultExpense, defaultIncome, overrides]);

  const selected = preview.filter((p) => p.include);
  // El servidor acepta hasta 1000 por vez (features/import/actions.ts).
  const tooMany = selected.length > MAX_IMPORT_ROWS;
  const duplicates = preview.filter((p) => p.duplicate).length;
  const errors = preview.filter((p) => p.error).length;

  function setOverride(idx: number, patch: { include?: boolean; categoryId?: string }) {
    setOverrides((o) => ({ ...o, [idx]: { ...o[idx], ...patch } }));
  }

  function doImport() {
    setResult(null);
    startTransition(async () => {
      const res = await importTransactionsAction({
        walletId: walletId || undefined,
        rows: selected.map((p) => ({ date: p.date!, description: p.description, amount: p.amount, type: p.type, categoryId: p.categoryId })),
      });
      setResult(res);
      if (res.ok) {
        setRaw([]);
        setFileName(null);
        setOverrides({});
      }
    });
  }

  const colSelect = (value: number, onChange: (v: number) => void, id: string, allowNone = false) => (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className={field}>
      {allowNone && <option value={-1}>—</option>}
      {header.map((h, i) => (
        <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
      ))}
    </select>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Importar del banco" description="Sube el archivo CSV de tu banco, revisa los movimientos y guárdalos de una vez." />

      {result?.ok && (
        <div className="rounded-2xl border px-4 py-3 text-sm bg-emerald-50 border-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300" role="status">
          Listo: importamos {result.count} {result.count === 1 ? "movimiento" : "movimientos"}.{" "}
          <Link href="/resumen" className="font-semibold underline">Verlos en el calendario</Link>
        </div>
      )}
      {result && !result.ok && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">{result.message}</p>
      )}

      <div className={card}>
        <label htmlFor="import-file" className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Archivo CSV</label>
        <input
          id="import-file"
          type="file"
          accept=".csv,text/csv,.txt"
          onChange={onFile}
          className="block w-full text-sm text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-500/10 dark:file:text-blue-400 hover:file:bg-blue-100"
        />
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          En la banca en línea busca &quot;Descargar movimientos&quot; o &quot;Exportar&quot; y elige CSV. Si solo te da Excel, ábrelo y guárdalo como CSV.
        </p>
        {readError && <p className="text-sm text-red-600 dark:text-red-400 mt-2" role="alert">{readError}</p>}
      </div>

      {raw.length > 0 && (
        <>
          <div className={`${card} space-y-4`}>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Columnas de {fileName}</h2>
              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="w-4 h-4 rounded" />
                La primera fila son títulos
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="map-date" className={lbl}>Fecha</label>
                {colSelect(mapping.date, (v) => setMapping({ ...mapping, date: v }), "map-date")}
              </div>
              <div>
                <label htmlFor="map-format" className={lbl}>Formato de fecha</label>
                <select id="map-format" value={dateFormat} onChange={(e) => setDateFormat(e.target.value as DateFormat)} className={field}>
                  {Object.entries(DATE_FORMAT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="map-desc" className={lbl}>Descripción</label>
                {colSelect(mapping.description, (v) => setMapping({ ...mapping, description: v }), "map-desc")}
              </div>
              <div>
                <label htmlFor="map-mode" className={lbl}>Montos</label>
                <select id="map-mode" value={mapping.amountMode} onChange={(e) => setMapping({ ...mapping, amountMode: e.target.value as Mapping["amountMode"] })} className={field}>
                  <option value="single">Una columna de monto</option>
                  <option value="split">Dos columnas (débito y crédito)</option>
                </select>
              </div>
              {mapping.amountMode === "single" ? (
                <>
                  <div>
                    <label htmlFor="map-amount" className={lbl}>Monto</label>
                    {colSelect(mapping.amount, (v) => setMapping({ ...mapping, amount: v }), "map-amount")}
                  </div>
                  <div>
                    <label htmlFor="map-sign" className={lbl}>¿Cómo vienen los gastos?</label>
                    <select id="map-sign" value={signMode} onChange={(e) => setSignMode(e.target.value as SignMode)} className={field}>
                      {Object.entries(SIGN_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="map-debit" className={lbl}>Débito (gastos)</label>
                    {colSelect(mapping.debit, (v) => setMapping({ ...mapping, debit: v }), "map-debit", true)}
                  </div>
                  <div>
                    <label htmlFor="map-credit" className={lbl}>Crédito (ingresos)</label>
                    {colSelect(mapping.credit, (v) => setMapping({ ...mapping, credit: v }), "map-credit", true)}
                  </div>
                </>
              )}
              {wallets.length > 0 && (
                <div>
                  <label htmlFor="map-wallet" className={lbl}>Cuenta</label>
                  <select id="map-wallet" value={walletId} onChange={(e) => setWalletId(e.target.value)} className={field}>
                    <option value="">Sin cuenta</option>
                    {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="map-def-exp" className={lbl}>Categoría para gastos sin regla</label>
                <select id="map-def-exp" value={defaultExpense} onChange={(e) => setDefaultExpense(e.target.value)} className={field}>
                  <CategoryOptions own={expenseCats} suggested={expenseNew} />
                </select>
              </div>
              <div>
                <label htmlFor="map-def-inc" className={lbl}>Categoría para ingresos sin regla</label>
                <select id="map-def-inc" value={defaultIncome} onChange={(e) => setDefaultIncome(e.target.value)} className={field}>
                  <CategoryOptions own={incomeCats} suggested={incomeNew} />
                </select>
              </div>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Revisa antes de guardar</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {preview.length} filas · {duplicates} posibles repetidos · {errors} con error
              </p>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-700/60 max-h-[32rem] overflow-y-auto -mx-2 px-2">
              {preview.map((p) => {
                const cats = p.type === "EXPENSE" ? expenseCats : incomeCats;
                const extra = p.type === "EXPENSE" ? expenseNew : incomeNew;
                return (
                  <li key={p.idx} className={`py-2.5 flex items-start gap-3 ${p.include ? "" : "opacity-60"}`}>
                    <input
                      type="checkbox"
                      checked={p.include}
                      disabled={Boolean(p.error) || !p.categoryId}
                      onChange={(e) => setOverride(p.idx, { include: e.target.checked })}
                      className="w-4 h-4 mt-1 rounded shrink-0"
                      aria-label={`Importar ${p.description || "fila " + (p.idx + 1)}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{p.description || "(sin descripción)"}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {p.date ?? body[p.idx][mapping.date]}
                        {p.duplicate && <span className="ml-2 text-amber-700 dark:text-amber-400 font-medium">Posible repetido</span>}
                        {p.error && <span className="ml-2 text-red-600 dark:text-red-400 font-medium">{p.error}</span>}
                        {p.byRule && <span className="ml-2 text-blue-600 dark:text-blue-400">Por regla</span>}
                      </p>
                    </div>
                    {!p.error && (
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`money text-sm font-semibold tabular-nums ${p.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                          {p.type === "INCOME" ? "+" : "-"}
                          {formatMoney(p.amount)}
                        </span>
                        <select
                          value={p.categoryId}
                          onChange={(e) => setOverride(p.idx, { categoryId: e.target.value })}
                          aria-label="Categoría"
                          className="max-w-[9rem] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                        >
                          <CategoryOptions own={cats} suggested={extra} />
                        </select>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={doImport}
                disabled={pending || selected.length === 0 || tooMany}
                className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {pending ? "Importando..." : `Importar ${selected.length} ${selected.length === 1 ? "movimiento" : "movimientos"}`}
              </button>
              {tooMany ? (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  Máximo {MAX_IMPORT_ROWS} movimientos por vez. Desmarca {selected.length - MAX_IMPORT_ROWS} o divide el archivo en partes.
                </p>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">Los posibles repetidos quedan sin marcar; márcalos si sí quieres guardarlos.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
