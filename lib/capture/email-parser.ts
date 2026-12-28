// Lector genérico de avisos de compra del banco (español e inglés). Devuelve SOLO campos ya
// interpretados (comercio, monto, tarjeta, fecha); el texto del correo no sale de esta función.
// Primero prueba las plantillas por banco (templates/); lo que falte lo busca con reglas generales.
import { parseAmountCents, detectCurrency, MAX_CAPTURE_CENTS } from "./parse-amount";
import { cleanMerchant } from "./normalize-merchant";
import { htmlToText, looksLikeHtml } from "./html-text";
import { BANK_TEMPLATES, type TemplateFields } from "./templates";
import type { ParsedCapture } from "./service";

export interface EmailInput {
  from: string;
  subject: string;
  text: string;
  /** Header Date del correo, si vino. */
  date?: string | null;
}

/** Panamá: UTC-5 todo el año. */
const PANAMA_OFFSET_MIN = -5 * 60;
const MAX_PAST_MS = 7 * 24 * 3600_000;
const MAX_FUTURE_MS = 10 * 60_000;

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const TX_WORDS = /\b(compra|consumo|cargo|debito|pago|transaccion|purchase|transaction|charged?)\b/;
// Publicidad del banco: si el asunto no habla de una transacción, se ignora el correo.
const PROMO_WORDS = /\b(descuento|promocion|oferta|aprovecha|sorteo|gana|regalo|cupon|cashback|beneficio)/;

// Monto con moneda delante ("B/. 4.50", "$4.50", "USD 4.50") o detrás ("4,50 USD").
const NUM = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const AMOUNT_RE = new RegExp(String.raw`(?:(B\/\.?|US\$|USD|PAB|\$)\s?(${NUM}))|(?:(${NUM})\s?(USD|US\$|PAB|B\/\.?|dolares|balboas)\b)`, "gi");
const AMOUNT_GOOD = /(monto|importe|total|amount|valor|por|cargo|charged|consumo|compra|purchase|debito)[^\n]{0,30}$/;
const AMOUNT_BAD = /(saldo|disponible|available|balance|limite|limit|credito disponible|pago minimo|minimum)[^\n]{0,30}$/;

function findAmount(text: string): { raw: string; cents: number } | null {
  let best: { raw: string; cents: number; score: number } | null = null;
  for (const m of text.matchAll(AMOUNT_RE)) {
    const raw = m[0];
    const cents = parseAmountCents(m[2] ?? m[3] ?? "");
    if (cents === null || cents <= 0 || cents > MAX_CAPTURE_CENTS) continue;
    const before = fold(text.slice(Math.max(0, (m.index ?? 0) - 45), m.index ?? 0));
    if (AMOUNT_BAD.test(before)) continue;
    const score = (AMOUNT_GOOD.test(before) ? 0 : 1000) + (m.index ?? 0) / 1000;
    if (!best || score < best.score) best = { raw: `${m[1] ?? ""}${m[2] ?? m[3]}${m[4] ? " " + m[4] : ""}`, cents, score };
  }
  return best ? { raw: best.raw, cents: best.cents } : null;
}

const MERCHANT_LABEL = /(?:^|\n|\s)(?:comercio|establecimiento|merchant|lugar|negocio|descripci[oó]n)\s*:\s*([^\n]{2,80})/i;
// Lookahead: no consume el texto, así "terminada en 1234 en SUPER 99" encuentra el segundo "en".
const MERCHANT_EN = /\b(?:en|at)\s+(?=([A-Z0-9][^\n]{1,80}))/g;
// Sin /i: los comercios suelen venir en MAYÚSCULAS ("SUPER EL MACHETAZO") y estas palabras, en minúscula.
const MERCHANT_STOP = /\s+(?:por|el d[ií]a|el|en|con|monto|de fecha|a las|on|for|para|fecha|importe|del|y)\b.*$/;
const NOT_MERCHANT = /^(?:(?:tu|su|la|el|los|las|un|una|linea|fecha|nuestra|nuestro|your|the|this|our)\b|(?:Tu|Su|Your|The|This|Our|Banco)\b)/;

function tidyMerchant(raw: string): string | null {
  const cut = raw.replace(MERCHANT_STOP, "").replace(/[\s.,;:]+$/, "").trim();
  if (cut.length < 2 || NOT_MERCHANT.test(cut)) return null;
  return cleanMerchant(cut);
}

function findMerchant(text: string): string | null {
  const labeled = MERCHANT_LABEL.exec(text);
  if (labeled) {
    const m = tidyMerchant(labeled[1]);
    if (m) return m;
  }
  for (const m of text.matchAll(MERCHANT_EN)) {
    const t = tidyMerchant(m[1]);
    if (t && !/^\$|^B\/|^\d/.test(t)) return t;
  }
  return null;
}

const CARD_RE = /(?:terminada en|terminacion|termina en|finalizada en|ending in|ending|\*{2,}|x{2,}[-\s]?(?:x{4}[-\s]?)*)\s*:?\s*(\d{4})\b/i;

function findCard(text: string): string | null {
  const m = CARD_RE.exec(fold(text));
  return m ? m[1] : null;
}

const MONTHS: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8,
  sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};

/** Hora del texto ("3:45 PM", "15:45:10", "07:05 p. m."). */
function parseClock(s: string): { h: number; mi: number; sec: number } | null {
  const m = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/i.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  const mi = Number(m[2]);
  const sec = Number(m[3] ?? 0);
  const ap = m[4]?.toLowerCase().replace(/[.\s]/g, "");
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || mi > 59 || sec > 59) return null;
  return { h, mi, sec };
}

/** Fecha del cuerpo en hora de Panamá: dd/mm/aaaa, aaaa-mm-dd, "28 dic 2026", "Dec 28, 2026". */
function findBodyDate(text: string): { date: Date; hasTime: boolean } | null {
  const t = fold(text);
  let y = 0, mo = 0, d = 0, rest = "";
  let m: RegExpExecArray | null;
  if ((m = /\b(\d{4})-(\d{2})-(\d{2})\b(.{0,25})/.exec(t))) {
    [y, mo, d, rest] = [Number(m[1]), Number(m[2]), Number(m[3]), m[4]];
  } else if ((m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b(.{0,25})/.exec(t))) {
    let a = Number(m[1]), b = Number(m[2]);
    if (b > 12 && a <= 12) [a, b] = [b, a]; // mm/dd cuando no hay duda
    [d, mo, y, rest] = [a, b, Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]), m[4]];
  } else if ((m = /\b(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z]*\.?\s+(?:de\s+)?(\d{4})\b(.{0,25})/.exec(t)) && MONTHS[m[2]]) {
    [d, mo, y, rest] = [Number(m[1]), MONTHS[m[2]], Number(m[3]), m[4]];
  } else if ((m = /\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b(.{0,25})/.exec(t)) && MONTHS[m[1]]) {
    [mo, d, y, rest] = [MONTHS[m[1]], Number(m[2]), Number(m[3]), m[4]];
  } else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const clock = parseClock(rest);
  const local = Date.UTC(y, mo - 1, d, clock?.h ?? 12, clock?.mi ?? 0, clock?.sec ?? 0);
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCDate() !== d) return null; // 31/02
  return { date: new Date(local - PANAMA_OFFSET_MIN * 60_000), hasTime: Boolean(clock) };
}

const inRange = (d: Date, now: Date) => {
  const diff = d.getTime() - now.getTime();
  return diff >= -MAX_PAST_MS && diff <= MAX_FUTURE_MS;
};

const panamaDay = (d: Date) => new Date(d.getTime() + PANAMA_OFFSET_MIN * 60_000).toISOString().slice(0, 10);

function pickTime(fields: TemplateFields, text: string, header: string | null | undefined, now: Date): Date {
  const headerDate = header ? new Date(header) : null;
  const headerOk = headerDate && !Number.isNaN(headerDate.getTime()) && inRange(headerDate, now) ? headerDate : null;
  const body = findBodyDate(fields.date ?? text);
  if (body && inRange(body.date, now)) {
    // Solo la fecha (sin hora): si el correo llegó ese mismo día, la hora de llegada es más precisa.
    if (!body.hasTime && headerOk && panamaDay(headerOk) === panamaDay(body.date)) return headerOk;
    return body.date;
  }
  return headerOk ?? now;
}

/**
 * Interpreta un aviso de compra. Null si no parece una transacción o no trae monto:
 * en ese caso no se guarda nada del correo (quien llama solo suma al contador).
 */
export function parseBankEmail(input: EmailInput, now = new Date()): ParsedCapture | null {
  const subject = (input.subject ?? "").slice(0, 500);
  const raw = (input.text ?? "").slice(0, 20_000);
  const text = looksLikeHtml(raw) ? htmlToText(raw) : raw.replace(/\r\n?/g, "\n");
  const all = `${subject}\n${text}`;
  if (!TX_WORDS.test(fold(all))) return null;
  if (PROMO_WORDS.test(fold(all)) && !TX_WORDS.test(fold(subject))) return null;

  const template = BANK_TEMPLATES.find((t) => t.match({ from: input.from, subject, text }));
  const fields: TemplateFields = template?.parse({ from: input.from, subject, text }) ?? {};

  const amount =
    (fields.amount && parseAmountCents(fields.amount) !== null ? { raw: fields.amount, cents: parseAmountCents(fields.amount)! } : null) ??
    findAmount(all);
  if (!amount || amount.cents <= 0 || amount.cents > MAX_CAPTURE_CENTS) return null;

  return {
    source: "email",
    merchant: (fields.merchant && cleanMerchant(fields.merchant)) || findMerchant(text) || findMerchant(subject) || "",
    amountCents: amount.cents,
    currency: detectCurrency(amount.raw),
    cardLast4: (fields.card && /(\d{4})\D*$/.exec(fields.card)?.[1]) || findCard(all),
    occurredAt: pickTime(fields, text, input.date, now),
  };
}

// ─── Confirmación de reenvío de Gmail ──────────────────────────────────────

export const GMAIL_FORWARDING_FROM = "forwarding-noreply@google.com";

/** Dirección del remitente ("Gmail <x@y.com>" → "x@y.com"). */
export function senderAddress(from: string): string {
  const m = /<([^>]+)>/.exec(from);
  return (m ? m[1] : from).trim().toLowerCase();
}

/** Código del correo de confirmación de reenvío de Gmail, o null. */
export function gmailForwardingCode(input: EmailInput): string | null {
  if (senderAddress(input.from) !== GMAIL_FORWARDING_FROM) return null;
  const subject = input.subject ?? "";
  const text = (input.text ?? "").slice(0, 20_000);
  const fromSubject = /\(#\s*(\d{6,12})\)/.exec(subject);
  if (fromSubject) return fromSubject[1];
  const fromBody = /(?:confirmation code|codigo de confirmacion)\s*:?\s*(\d{6,12})/i.exec(fold(looksLikeHtml(text) ? htmlToText(text) : text));
  return fromBody ? fromBody[1] : null;
}
