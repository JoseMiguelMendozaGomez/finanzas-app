// Correos reenviados a <alias>@captura.inverza.dev. El Worker de correo (workers/email-capture)
// los lee y los manda aquí con un secreto compartido. Se guardan SOLO campos interpretados:
// ni el texto, ni el asunto, ni el remitente llegan a la base ni a los logs.
import { z } from "zod";
import { safeEqual } from "@/lib/security/safe-equal";
import { ALIAS_RE } from "./token";
import { gmailForwardingCode, parseBankEmail } from "./email-parser";
import { ingestCapture, type CaptureRepo, type CaptureResponse } from "./service";
import { overLimit } from "./rate-window";

export const MAX_EMAIL_BODY = 32 * 1024;
export const MAX_EMAIL_TEXT = 20 * 1024;
export const GMAIL_CODE_TTL_MS = 24 * 3600_000;

export interface EmailCaptureRepo extends CaptureRepo {
  findActiveByAlias(alias: string): Promise<{ id: string; userId: string } | null>;
  incrementUnparsed(tokenId: string): Promise<void>;
  saveForwardingCode(userId: string, code: string, expiresAt: Date): Promise<void>;
}

const emailSchema = z.object({
  alias: z.string().max(64),
  from: z.string().max(320).default(""),
  subject: z.string().max(1000).default(""),
  text: z.string().max(MAX_EMAIL_TEXT * 2).default(""),
  date: z.string().max(100).nullable().optional(),
});

const NOT_FOUND: CaptureResponse = { status: 404, body: { error: "No encontrado" } };

/** Compara el secreto del Worker en tiempo constante. Sin secreto configurado, nada pasa. */
export async function validCaptureSecret(given: string | null, expected: string | undefined): Promise<boolean> {
  if (!expected || expected.length < 32 || !given) return false;
  return safeEqual(given, expected);
}

export async function handleEmailCapture(repo: EmailCaptureRepo, raw: unknown, now = new Date()): Promise<CaptureResponse> {
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { status: 400, body: { error: "Cuerpo inválido" } };
  const alias = parsed.data.alias.trim().toLowerCase();
  if (!ALIAS_RE.test(alias)) return NOT_FOUND;
  const token = await repo.findActiveByAlias(alias);
  if (!token) return NOT_FOUND;
  if (overLimit(await repo.hitRate(token.id, "email", now))) return { status: 429, body: { error: "Demasiados correos en la última hora" } };

  const input = { ...parsed.data, text: parsed.data.text.slice(0, MAX_EMAIL_TEXT) };
  const code = gmailForwardingCode(input);
  if (code) {
    await repo.saveForwardingCode(token.userId, code, new Date(now.getTime() + GMAIL_CODE_TTL_MS));
    return { status: 202, body: { kind: "gmail-code" } };
  }

  const capture = parseBankEmail(input, now);
  if (!capture) {
    await repo.incrementUnparsed(token.id);
    return { status: 202, body: { kind: "unparsed" } };
  }
  const result = await ingestCapture(repo, token.userId, capture);
  await repo.markUsed(token.id, now);
  return { status: 202, body: { kind: "expense", id: result.id, status: result.status, deduped: result.deduped } };
}
