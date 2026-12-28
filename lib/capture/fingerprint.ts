// Huella y dedupe de compras capturadas. Una misma compra puede llegar por Apple Pay y
// por el correo del banco: si ya existe una pendiente o confirmada con la misma huella
// (o mismo monto y comercio parecido) a ±10 minutos, no se crea otra; se suma la vía.
import { createHash } from "node:crypto";
import { similarMerchants } from "./normalize-merchant";

export const DEDUPE_WINDOW_MS = 10 * 60 * 1000;

export type CaptureSource = "applepay" | "email";
export const CAPTURE_SOURCES: readonly CaptureSource[] = ["applepay", "email"];

export function captureFingerprint(userId: string, amountCents: number, merchantNorm: string): string {
  return createHash("sha256").update(`${userId}|${amountCents}|${merchantNorm}`).digest("hex");
}

export interface DedupeCandidate {
  id: string;
  userId: string;
  amountCents: number;
  merchantNorm: string;
  fingerprint: string;
  occurredAt: Date;
  status: string;
  sources: string[];
}

export interface IncomingCapture {
  userId: string;
  amountCents: number;
  merchantNorm: string;
  fingerprint: string;
  occurredAt: Date;
}

/** Rango de fechas donde buscar duplicados. */
export function dedupeRange(at: Date) {
  return { from: new Date(at.getTime() - DEDUPE_WINDOW_MS), to: new Date(at.getTime() + DEDUPE_WINDOW_MS) };
}

/**
 * El registro existente que es la misma compra, o null. Solo cuenta si es del mismo usuario,
 * está PENDING o CONFIRMED (lo descartado no frena una compra nueva), es del mismo monto y
 * está dentro de ±10 min. Prefiere la huella exacta y luego la más cercana en el tiempo.
 */
export function findDuplicate<T extends DedupeCandidate>(incoming: IncomingCapture, existing: T[]): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const e of existing) {
    if (e.userId !== incoming.userId) continue;
    if (e.status !== "PENDING" && e.status !== "CONFIRMED") continue;
    if (e.amountCents !== incoming.amountCents) continue;
    const gap = Math.abs(e.occurredAt.getTime() - incoming.occurredAt.getTime());
    if (gap > DEDUPE_WINDOW_MS) continue;
    const exact = e.fingerprint === incoming.fingerprint;
    if (!exact && !similarMerchants(e.merchantNorm, incoming.merchantNorm)) continue;
    const score = (exact ? 0 : DEDUPE_WINDOW_MS + 1) + gap;
    if (score < bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return best;
}

/** sources[] con la vía nueva añadida una sola vez. */
export function mergeSources(sources: string[], source: CaptureSource): string[] {
  return sources.includes(source) ? sources : [...sources, source];
}
