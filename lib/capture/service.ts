// Núcleo de la captura automática, sin Next ni Prisma: recibe un repositorio (repo.ts en
// producción, uno en memoria en las pruebas). Aquí viven las reglas de seguridad:
// clave válida y no revocada, límite por hora, validación del cuerpo y dedupe por usuario.
import { z } from "zod";
import { MAX_CAPTURE_CENTS, detectCurrency, parseAmountCents } from "./parse-amount";
import { cleanMerchant, normalizeMerchant, MAX_MERCHANT } from "./normalize-merchant";
import { captureFingerprint, dedupeRange, findDuplicate, mergeSources, type CaptureSource, type DedupeCandidate } from "./fingerprint";
import { bearerToken, verifyCaptureToken, type StoredToken } from "./token";
import { extractLast4, parseCaptureTime } from "./fields";
import { overLimit } from "./rate-window";

export type RateKind = "api" | "email";

export interface NewPending {
  userId: string;
  amountCents: number;
  currency: string;
  merchant: string;
  merchantNorm: string;
  cardLast4: string | null;
  occurredAt: Date;
  source: CaptureSource;
  sources: string[];
  suggestedCategoryId: string | null;
  fingerprint: string;
}

/** Lo que la captura necesita de la base. Toda consulta va filtrada por userId. */
export interface CaptureRepo {
  findTokenByHash(hash: string): Promise<StoredToken | null>;
  /** Suma 1 al contador de la ventana y devuelve el total de la hora en curso. */
  hitRate(tokenId: string, kind: RateKind, now: Date): Promise<number>;
  markUsed(tokenId: string, now: Date): Promise<void>;
  suggestCategory(userId: string, merchant: string, merchantNorm: string): Promise<string | null>;
  /**
   * Corre `fn` con un candado por usuario (dos capturas de la misma compra que llegan a la vez
   * no crean dos pendientes).
   */
  withUserLock<T>(userId: string, fn: (tx: CaptureTx) => Promise<T>): Promise<T>;
}

export interface CaptureTx {
  findRecent(userId: string, amountCents: number, from: Date, to: Date): Promise<(DedupeCandidate & { status: string })[]>;
  setSources(userId: string, id: string, sources: string[]): Promise<void>;
  create(data: NewPending): Promise<{ id: string }>;
}

export interface ParsedCapture {
  source: CaptureSource;
  merchant: string;
  amountCents: number;
  currency: string;
  cardLast4: string | null;
  occurredAt: Date;
}

export interface IngestResult {
  id: string;
  status: string;
  deduped: boolean;
}

/** Guarda una captura ya interpretada, o suma la vía a la misma compra si ya existe. */
export async function ingestCapture(repo: CaptureRepo, userId: string, c: ParsedCapture): Promise<IngestResult> {
  const merchant = cleanMerchant(c.merchant) || "Compra sin comercio";
  const merchantNorm = normalizeMerchant(merchant);
  const fingerprint = captureFingerprint(userId, c.amountCents, merchantNorm);
  const suggestedCategoryId = await repo.suggestCategory(userId, merchant, merchantNorm);
  return repo.withUserLock(userId, async (tx) => {
    const { from, to } = dedupeRange(c.occurredAt);
    const recent = await tx.findRecent(userId, c.amountCents, from, to);
    const dup = findDuplicate({ userId, amountCents: c.amountCents, merchantNorm, fingerprint, occurredAt: c.occurredAt }, recent);
    if (dup) {
      const sources = mergeSources(dup.sources, c.source);
      if (sources !== dup.sources) await tx.setSources(userId, dup.id, sources);
      return { id: dup.id, status: dup.status, deduped: true };
    }
    const created = await tx.create({
      userId,
      amountCents: c.amountCents,
      currency: c.currency,
      merchant,
      merchantNorm,
      cardLast4: c.cardLast4,
      occurredAt: c.occurredAt,
      source: c.source,
      sources: [c.source],
      suggestedCategoryId,
      fingerprint,
    });
    return { id: created.id, status: "PENDING", deduped: false };
  });
}

// ─── POST /api/capture (atajo de Apple Pay) ────────────────────────────────

export const MAX_CAPTURE_BODY = 4 * 1024;

const bodySchema = z.object({
  source: z.string().max(20).transform((s) => s.toLowerCase().replace(/[\s_-]/g, "")).pipe(z.literal("applepay")),
  merchant: z.string().max(MAX_MERCHANT * 2).optional().nullable(),
  amount: z.union([z.number(), z.string().max(40)]),
  card: z.string().max(80).optional().nullable(),
  at: z.union([z.string().max(60), z.number()]).optional().nullable(),
});

export interface CaptureResponse {
  status: number;
  body: Record<string, unknown>;
}

const UNAUTHORIZED: CaptureResponse = { status: 401, body: { error: "No autorizado" } };

/** Interpreta el cuerpo JSON del atajo. Devuelve la captura o el mensaje de error (400). */
export function parseCaptureBody(raw: unknown, now: Date): ParsedCapture | { error: string } {
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return { error: "Cuerpo inválido: se espera { source: \"applepay\", merchant, amount, card?, at? }" };
  const { merchant, amount, card, at } = parsed.data;
  if (merchant && merchant.trim().length > MAX_MERCHANT) return { error: `El comercio admite hasta ${MAX_MERCHANT} caracteres` };
  const amountCents = parseAmountCents(amount);
  if (amountCents === null || amountCents <= 0 || amountCents > MAX_CAPTURE_CENTS) {
    return { error: "Monto inválido: debe ser mayor que 0 y hasta 100000" };
  }
  return {
    source: "applepay",
    merchant: merchant ?? "",
    amountCents,
    currency: detectCurrency(amount),
    cardLast4: extractLast4(card),
    occurredAt: parseCaptureTime(at, now),
  };
}

/**
 * Atiende una captura con clave. Orden: clave (401 sin detalles) → límite por hora (429) →
 * cuerpo (400) → guardar (202). Nunca devuelve datos: solo id, estado y si se unió a otra.
 */
export async function handleApiCapture(
  repo: CaptureRepo,
  req: { authorization: string | null; body: unknown },
  now = new Date()
): Promise<CaptureResponse> {
  const token = await verifyCaptureToken(bearerToken(req.authorization), (h) => repo.findTokenByHash(h));
  if (!token) return UNAUTHORIZED;
  if (overLimit(await repo.hitRate(token.id, "api", now))) {
    return { status: 429, body: { error: "Demasiadas capturas en la última hora" } };
  }
  const capture = parseCaptureBody(req.body, now);
  if ("error" in capture) return { status: 400, body: { error: capture.error } };
  const result = await ingestCapture(repo, token.userId, capture);
  await repo.markUsed(token.id, now);
  return { status: 202, body: { id: result.id, status: result.status, deduped: result.deduped } };
}
