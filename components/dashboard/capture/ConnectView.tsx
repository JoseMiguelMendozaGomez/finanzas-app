"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import BottomSheet from "@/components/dashboard/capture/BottomSheet";
import { generateCaptureKeyAction, revokeCaptureKeyAction } from "@/features/capture/actions";
import type { CaptureSettings } from "@/features/capture/queries";

const card = "bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 sm:p-8 space-y-4";
const h2 = "text-base font-semibold text-slate-900 dark:text-slate-50";
const muted = "text-sm text-slate-500 dark:text-slate-400";
const btnPrimary = "py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60";
const btnOutline =
  "py-2.5 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60";

/** "hace 5 minutos", "hace 2 días". */
function timeAgo(iso: string) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 30],
    ["month", 12],
  ];
  let value = diff;
  for (const [unit, size] of steps) {
    if (Math.abs(value) < size) return rtf.format(Math.round(value), unit);
    value /= size;
  }
  return rtf.format(Math.round(value), "year");
}

function CopyButton({ text, label = "Copiar", testId }: { text: string; label?: string; testId?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Sin permiso de portapapeles: se selecciona para copiar a mano.
          const range = document.createRange();
          const el = document.querySelector(`[data-copy-source="${testId}"]`);
          if (el) {
            range.selectNodeContents(el);
            window.getSelection()?.removeAllRanges();
            window.getSelection()?.addRange(range);
          }
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="shrink-0 py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
    >
      {copied ? "Copiado" : label}
    </button>
  );
}

/** Texto largo (clave, dirección) que se puede copiar; parte en cualquier carácter para no desbordar. */
function CopyBox({ value, testId }: { value: string; testId: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 p-2 pl-3">
      <code data-copy-source={testId} data-testid={`${testId}-value`} className="min-w-0 flex-1 break-all text-sm text-slate-800 dark:text-slate-100 font-mono select-all">
        {value}
      </code>
      <CopyButton text={value} testId={testId} />
    </div>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
          <span className="shrink-0 w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs font-bold flex items-center justify-center">
            {i + 1}
          </span>
          <span className="min-w-0 pt-0.5 break-words">{item}</span>
        </li>
      ))}
    </ol>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => (
  <code className="font-mono text-[13px] bg-slate-100 dark:bg-slate-700 rounded px-1 py-0.5 break-all">{children}</code>
);

export default function ConnectView({ settings, baseUrl }: { settings: CaptureSettings; baseUrl: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [sheet, setSheet] = useState<"regenerate" | "revoke" | null>(null);
  const [pending, start] = useTransition();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  const active = settings.hasKey || Boolean(token);

  function generate() {
    setSheet(null);
    setMessage(null);
    start(async () => {
      const res = await generateCaptureKeyAction();
      if (res.ok) setToken(res.token);
      else setMessage({ ok: false, text: res.message });
    });
  }

  function revoke() {
    setSheet(null);
    setMessage(null);
    start(async () => {
      const res = await revokeCaptureKeyAction();
      setToken(null);
      setMessage(res.ok ? { ok: true, text: "Captura apagada. La clave ya no sirve y los correos a tu dirección se rechazan." } : { ok: false, text: res.message ?? "No se pudo revocar." });
    });
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <Link href="/perfil" className="text-sm text-slate-500 dark:text-slate-400 hover:underline">
          ‹ Perfil
        </Link>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">Conectar</h1>
        <p className={`mt-1 ${muted}`}>
          Tus compras llegan solas a <Link href="/por-confirmar" className="underline">Por confirmar</Link>. Tú solo revisas y confirmas.
          Nunca te pedimos la clave del banco.
        </p>
      </div>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`text-sm rounded-xl px-4 py-3 ${message.ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"}`}
        >
          {message.text}
        </p>
      )}

      {settings.revoked && !token && (
        <p className="text-sm rounded-xl px-4 py-3 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300" data-capture-off>
          La captura está apagada. Genera una clave nueva para encenderla otra vez; tu dirección de correo sigue siendo la misma.
        </p>
      )}

      {/* a) Apple Pay */}
      <section className={card} aria-labelledby="applepay-title" data-connect-applepay>
        <div>
          <h2 id="applepay-title" className={h2}>
            Apple Pay (iPhone)
          </h2>
          <p className={`mt-1 ${muted}`}>Un atajo del iPhone avisa a Inverza cada vez que pagas con Apple Pay.</p>
        </div>

        {token ? (
          <div className="space-y-2" data-token-once>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Tu clave</p>
            <CopyBox value={token} testId="copy-token" />
            <p className="text-sm rounded-xl px-3 py-2 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              Cópiala ahora: no se vuelve a mostrar. Si la pierdes, genera otra.
            </p>
          </div>
        ) : active ? (
          <p className="text-sm text-slate-700 dark:text-slate-300" data-key-active>
            Clave activa: <Mono>ivz_{settings.prefix}…</Mono>
          </p>
        ) : (
          <button type="button" onClick={generate} disabled={pending} className={btnPrimary} data-generate-key>
            {pending ? "Generando..." : "Generar clave"}
          </button>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Guía de Atajos</p>
          <Steps
            items={[
              <>Abre <strong>Atajos</strong> › <strong>Automatización</strong> › <strong>+</strong> › <strong>Transacción</strong> (en iOS 26 o más nuevo puede llamarse «Cartera»).</>,
              <>Elige tus tarjetas y marca <strong>Ejecutar inmediatamente</strong> (apaga «Notificar al ejecutar»).</>,
              <>Acción: <strong>Obtener contenido de URL</strong>. URL: <Mono>{baseUrl}/api/capture</Mono>, Método <strong>POST</strong>.</>,
              <>Encabezados: <Mono>Authorization</Mono> = <Mono>Bearer {token ?? "<tu clave>"}</Mono>; <Mono>Content-Type</Mono> = <Mono>application/json</Mono>.</>,
              <>Cuerpo JSON con: <Mono>source</Mono>=«applepay», <Mono>merchant</Mono>=Comercio, <Mono>amount</Mono>=Importe, <Mono>card</Mono>=Tarjeta, <Mono>at</Mono>=Fecha actual (variables de la entrada del atajo).</>,
              <>Haz una compra pequeña y revisa <Link href="/por-confirmar" className="underline">Por confirmar</Link>.</>,
            ]}
          />
        </div>
      </section>

      {/* b) Correo del banco */}
      <section className={card} aria-labelledby="email-title" data-connect-email>
        <div>
          <h2 id="email-title" className={h2}>
            Correo del banco (iPhone y Android)
          </h2>
          <p className={`mt-1 ${muted}`}>
            Reenvía los avisos de compra de tu banco a tu dirección personal. Solo guardamos comercio, monto, fecha y los últimos 4
            dígitos; el texto del correo no se guarda.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Tu dirección personal</p>
          <CopyBox value={settings.email} testId="copy-email" />
        </div>

        {settings.gmailCode && (
          <p className="text-sm rounded-xl px-4 py-3 bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300" data-gmail-code>
            Código de Gmail: <strong className="font-mono text-base tracking-wider">{settings.gmailCode.code}</strong>
          </p>
        )}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-4 py-3">
            <dt className={muted}>Última captura</dt>
            <dd className="font-semibold text-slate-800 dark:text-slate-100" data-last-capture>
              {settings.lastUsedAt ? (mounted ? timeAgo(settings.lastUsedAt) : "…") : "Aún ninguna"}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-4 py-3">
            <dt className={muted}>Correos que no entendí</dt>
            <dd className="font-semibold text-slate-800 dark:text-slate-100" data-unparsed>
              {settings.unparsedCount}
            </dd>
          </div>
        </dl>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Guía de correo</p>
          <Steps
            items={[
              <>En tu correo (Gmail: <strong>Ajustes › Reenvío</strong>; Outlook o iCloud: una <strong>regla</strong>) reenvía solo los avisos de tu banco a tu dirección personal.</>,
              <>Gmail pide confirmar: el código aparecerá aquí, en esta página.</>,
              <>Verifica que tu banco te avise de cada compra (en la app o la web del banco, sección de alertas).</>,
            ]}
          />
        </div>
      </section>

      {/* c) Revocar / regenerar */}
      {active && (
        <section className={card} aria-labelledby="key-title">
          <div>
            <h2 id="key-title" className={h2}>
              Tu clave
            </h2>
            <p className={`mt-1 ${muted}`}>
              Si perdiste el teléfono o crees que alguien vio tu clave, cámbiala. Revocar apaga la captura (clave y correo) hasta que
              generes otra.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSheet("regenerate")} disabled={pending} className={btnOutline} data-regenerate>
              Regenerar clave
            </button>
            <button
              type="button"
              onClick={() => setSheet("revoke")}
              disabled={pending}
              className="py-2.5 px-5 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-60"
              data-revoke
            >
              Revocar
            </button>
          </div>
        </section>
      )}

      <BottomSheet
        open={sheet !== null}
        title={sheet === "revoke" ? "¿Revocar la clave?" : "¿Generar una clave nueva?"}
        onClose={() => setSheet(null)}
      >
        <p className={muted}>
          {sheet === "revoke"
            ? "El atajo dejará de funcionar y los correos a tu dirección se rechazarán. Podrás encenderla otra vez generando una clave."
            : "La clave actual deja de funcionar al instante. Tendrás que pegar la nueva en el atajo del iPhone."}
        </p>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button type="button" onClick={() => setSheet(null)} className={btnOutline}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={sheet === "revoke" ? revoke : generate}
            className={sheet === "revoke" ? "py-2.5 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold" : btnPrimary}
            data-sheet-confirm
          >
            {sheet === "revoke" ? "Revocar" : "Generar nueva"}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
