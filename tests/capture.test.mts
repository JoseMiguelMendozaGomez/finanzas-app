import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmountCents, detectCurrency } from "../lib/capture/parse-amount";
import { normalizeMerchant, similarMerchants, cleanMerchant } from "../lib/capture/normalize-merchant";
import { captureFingerprint, findDuplicate, mergeSources, DEDUPE_WINDOW_MS } from "../lib/capture/fingerprint";
import { generateCaptureToken, generateEmailAlias, hashCaptureToken, bearerToken, verifyCaptureToken, ALIAS_RE } from "../lib/capture/token";
import { suggestCategoryId } from "../lib/capture/suggest-category";
import { extractLast4, parseCaptureTime } from "../lib/capture/fields";
import { nextRateWindow, CAPTURE_LIMIT_PER_HOUR } from "../lib/capture/rate-window";
import { handleApiCapture, ingestCapture, type CaptureRepo, type NewPending } from "../lib/capture/service";

// ─── Montos ────────────────────────────────────────────────────────────────

test("parse-amount: formatos aceptados", () => {
  const cases: [unknown, number][] = [
    [4.5, 450],
    [12, 1200],
    ["4.50", 450],
    ["$4.50", 450],
    ["$ 4.50", 450],
    ["B/. 4.50", 450],
    ["B/.4.50", 450],
    ["B/4.5", 450],
    ["4,50", 450],
    ["USD 4.50", 450],
    ["4.50 USD", 450],
    ["4,50 US$", 450],
    ["1,234.56", 123456],
    ["1.234,56", 123456],
    ["1,234", 123400],
    ["1.234.567", 123456700],
    ["0.99", 99],
    [".99", 99],
    ["  7  ", 700],
    ["+3.10", 310],
    ["12\u00a0345,00", 1234500],
    ["100000", 10000000],
  ];
  for (const [input, cents] of cases) assert.equal(parseAmountCents(input), cents, JSON.stringify(input));
});

test("parse-amount: lo que no es un monto claro da null", () => {
  for (const bad of ["", "abc", "4.505", "1.2.3", "-4.50", "$-4", "4 50x", "1,23,4", "1.234,56.7", null, undefined, {}, NaN, Infinity, -1, 4.505, "9".repeat(50), "4..5"]) {
    assert.equal(parseAmountCents(bad), null, JSON.stringify(bad));
  }
});

test("parse-amount: moneda", () => {
  assert.equal(detectCurrency("B/. 4.50"), "PAB");
  assert.equal(detectCurrency("$4.50"), "USD");
  assert.equal(detectCurrency(4.5), "USD");
});

// ─── Comercios ─────────────────────────────────────────────────────────────

test("normalize-merchant: minúsculas, sin tildes, sin sucursal ni sufijo de terminal", () => {
  assert.equal(normalizeMerchant("Café Durán"), "cafe duran");
  assert.equal(normalizeMerchant("SUPER 99 #123"), "super");
  assert.equal(normalizeMerchant("Super99 Sucursal 12"), "super99");
  assert.equal(normalizeMerchant("AMZN Mktp US*2K4AB12"), "amzn mktp us");
  assert.equal(normalizeMerchant("UBER *TRIP"), "uber");
  assert.equal(normalizeMerchant("Farmacias Arrocha No. 45"), "farmacias arrocha");
  assert.equal(normalizeMerchant("  Rey   -  El Dorado  "), "rey el dorado");
  assert.equal(normalizeMerchant("7-Eleven"), "eleven");
  assert.equal(normalizeMerchant("123"), "123", "si todo era número, se conserva");
  assert.equal(cleanMerchant("a\u0000b\n c"), "a b c");
  assert.equal(cleanMerchant("x".repeat(300)).length, 120);
});

test("similarMerchants: Apple Pay y el banco nombran distinto al mismo comercio", () => {
  assert.ok(similarMerchants("super", "super via espana"));
  assert.ok(similarMerchants("farmacias arrocha", "farmacia arrocha"));
  assert.ok(similarMerchants("mcdonalds", "mcdonald s"));
  assert.ok(!similarMerchants("rey", "riba smith"));
  assert.ok(!similarMerchants("uber", "netflix"));
  assert.ok(!similarMerchants("", "x"));
});

// ─── Dedupe ────────────────────────────────────────────────────────────────

const T0 = new Date("2026-12-29T15:00:00Z");
const at = (min: number) => new Date(T0.getTime() + min * 60_000);
function row(p: Partial<{ id: string; userId: string; amountCents: number; merchantNorm: string; occurredAt: Date; status: string; sources: string[] }>) {
  const userId = p.userId ?? "u1";
  const amountCents = p.amountCents ?? 450;
  const merchantNorm = p.merchantNorm ?? "super";
  return {
    id: p.id ?? "p1",
    userId,
    amountCents,
    merchantNorm,
    fingerprint: captureFingerprint(userId, amountCents, merchantNorm),
    occurredAt: p.occurredAt ?? T0,
    status: p.status ?? "PENDING",
    sources: p.sources ?? ["applepay"],
  };
}
const incoming = (p: Partial<{ userId: string; amountCents: number; merchantNorm: string; occurredAt: Date }> = {}) => {
  const userId = p.userId ?? "u1";
  const amountCents = p.amountCents ?? 450;
  const merchantNorm = p.merchantNorm ?? "super";
  return { userId, amountCents, merchantNorm, fingerprint: captureFingerprint(userId, amountCents, merchantNorm), occurredAt: p.occurredAt ?? T0 };
};

test("fingerprint: depende de usuario, monto y comercio", () => {
  const f = captureFingerprint("u1", 450, "super");
  assert.match(f, /^[a-f0-9]{64}$/);
  assert.equal(f, captureFingerprint("u1", 450, "super"));
  assert.notEqual(f, captureFingerprint("u2", 450, "super"));
  assert.notEqual(f, captureFingerprint("u1", 451, "super"));
  assert.notEqual(f, captureFingerprint("u1", 450, "rey"));
});

test("dedupe: ventana de ±10 minutos", () => {
  assert.equal(findDuplicate(incoming({ occurredAt: at(9) }), [row({})])?.id, "p1");
  assert.equal(findDuplicate(incoming({ occurredAt: at(-10) }), [row({})])?.id, "p1", "justo 10 min antes cuenta");
  assert.equal(findDuplicate(incoming({ occurredAt: new Date(T0.getTime() + DEDUPE_WINDOW_MS + 1) }), [row({})]), null);
  assert.equal(findDuplicate(incoming({ occurredAt: at(-11) }), [row({})]), null);
});

test("dedupe: mismo monto y comercio parecido; otro monto o comercio no", () => {
  assert.equal(findDuplicate(incoming({ merchantNorm: "super via espana" }), [row({})])?.id, "p1");
  assert.equal(findDuplicate(incoming({ amountCents: 451 }), [row({})]), null);
  assert.equal(findDuplicate(incoming({ merchantNorm: "netflix" }), [row({})]), null);
});

test("dedupe: confirmado cuenta, descartado no; prefiere la huella exacta", () => {
  assert.equal(findDuplicate(incoming(), [row({ status: "CONFIRMED" })])?.id, "p1");
  assert.equal(findDuplicate(incoming(), [row({ status: "DISCARDED" })]), null);
  const near = row({ id: "parecido", merchantNorm: "super via espana", occurredAt: at(0) });
  const exact = row({ id: "exacto", occurredAt: at(8) });
  assert.equal(findDuplicate(incoming(), [near, exact])?.id, "exacto");
});

test("dedupe: nunca une compras de usuarios distintos", () => {
  assert.equal(findDuplicate(incoming({ userId: "u2" }), [row({ userId: "u1" })]), null);
});

test("mergeSources añade la vía una sola vez", () => {
  const s = ["applepay"];
  assert.equal(mergeSources(s, "applepay"), s);
  assert.deepEqual(mergeSources(s, "email"), ["applepay", "email"]);
});

// ─── Campos ────────────────────────────────────────────────────────────────

test("tarjeta y hora", () => {
  assert.equal(extractLast4("Visa ••1234"), "1234");
  assert.equal(extractLast4("xxxx-xxxx-xxxx-9876"), "9876");
  assert.equal(extractLast4("Mastercard"), null);
  assert.equal(extractLast4(1234), null);
  const now = new Date("2026-12-29T15:00:00Z");
  assert.equal(parseCaptureTime("2026-12-29T14:55:00Z", now).toISOString(), "2026-12-29T14:55:00.000Z");
  assert.equal(parseCaptureTime("2026-12-29T09:55:00-05:00", now).toISOString(), "2026-12-29T14:55:00.000Z");
  assert.equal(parseCaptureTime("27 dic 2026, 3:45 p. m.", now), now, "fecha en el idioma del iPhone → ahora");
  assert.equal(parseCaptureTime("2020-01-01T00:00:00Z", now), now, "muy vieja → ahora");
  assert.equal(parseCaptureTime("2027-01-01T00:00:00Z", now), now, "en el futuro → ahora");
  assert.equal(parseCaptureTime(Math.floor(now.getTime() / 1000) - 60, now).toISOString(), "2026-12-29T14:59:00.000Z");
});

// ─── Categoría sugerida ────────────────────────────────────────────────────

test("suggest-category: reglas de gasto, luego lo último confirmado", () => {
  const rules = [
    { id: "r1", keyword: "super", categoryId: "comida", categoryType: "EXPENSE" as const },
    { id: "r2", keyword: "super 99", categoryId: "mercado", categoryType: "EXPENSE" as const },
    { id: "r3", keyword: "uber", categoryId: "ingreso-x", categoryType: "INCOME" as const },
  ];
  assert.equal(suggestCategoryId("SUPER 99 #12", rules), "mercado", "la palabra más larga gana");
  assert.equal(suggestCategoryId("UBER *TRIP", rules), null, "una regla de ingreso no aplica a un gasto");
  assert.equal(suggestCategoryId("UBER *TRIP", rules, "transporte"), "transporte");
});

// ─── Claves ────────────────────────────────────────────────────────────────

test("token: forma, hash y prefijo", () => {
  const { token, hash, prefix } = generateCaptureToken();
  assert.match(token, /^ivz_[A-Za-z0-9_-]{43}$/);
  assert.equal(hash, hashCaptureToken(token));
  assert.notEqual(hash, token);
  assert.equal(prefix, token.slice(4, 10));
  assert.notEqual(generateCaptureToken().token, token);
  assert.match(generateEmailAlias(), ALIAS_RE);
  assert.equal(bearerToken(`Bearer ${token}`), token);
  assert.equal(bearerToken(`bearer ${token}`), token);
  assert.equal(bearerToken(token), null);
  assert.equal(bearerToken("Bearer ivz_corta"), null);
  assert.equal(bearerToken(null), null);
});

test("token: inválido, revocado o desconocido no pasa", async () => {
  const { token, hash } = generateCaptureToken();
  const ok = { id: "t1", userId: "u1", tokenHash: hash, revokedAt: null };
  assert.equal(await verifyCaptureToken(token, async (h) => (h === hash ? ok : null)), ok);
  assert.equal(await verifyCaptureToken(token, async () => ({ ...ok, revokedAt: new Date() })), null, "revocado");
  assert.equal(await verifyCaptureToken(token, async () => ({ ...ok, tokenHash: null })), null, "sin clave");
  assert.equal(await verifyCaptureToken(token, async () => null), null, "desconocido");
  assert.equal(await verifyCaptureToken("ivz_x", async () => ok), null, "forma inválida ni consulta la base");
  // Una fila con otro hash (no debería pasar, pero se compara igual).
  assert.equal(await verifyCaptureToken(token, async () => ({ ...ok, tokenHash: "0".repeat(64) })), null);
});

// ─── Límite por hora ───────────────────────────────────────────────────────

test("rate limit: ventana fija de una hora", () => {
  const t = new Date("2026-12-29T15:00:00Z");
  let w = nextRateWindow(null, 0, t);
  assert.deepEqual(w, { start: t, count: 1 });
  w = nextRateWindow(w.start, w.count, new Date(t.getTime() + 59 * 60_000));
  assert.equal(w.count, 2);
  w = nextRateWindow(w.start, w.count, new Date(t.getTime() + 60 * 60_000));
  assert.equal(w.count, 1, "a la hora se reinicia");
});

// ─── Servicio completo con un repositorio en memoria ───────────────────────

function memoryRepo() {
  const tokens = new Map<string, { id: string; userId: string; tokenHash: string | null; revokedAt: Date | null; apiStart: Date | null; apiCount: number; lastUsedAt: Date | null }>();
  const pending: (NewPending & { id: string; status: string })[] = [];
  let n = 0;
  let locks = 0;
  const repo: CaptureRepo = {
    async findTokenByHash(hash) {
      for (const t of tokens.values()) if (t.tokenHash === hash) return t;
      return null;
    },
    async hitRate(id, _kind, now) {
      const t = tokens.get(id)!;
      const w = nextRateWindow(t.apiStart, t.apiCount, now);
      t.apiStart = w.start;
      t.apiCount = w.count;
      return w.count;
    },
    async markUsed(id, now) {
      tokens.get(id)!.lastUsedAt = now;
    },
    async suggestCategory() {
      return null;
    },
    async withUserLock(_userId, fn) {
      locks++;
      return fn({
        async findRecent(userId, amountCents, from, to) {
          return pending.filter((p) => p.userId === userId && p.amountCents === amountCents && p.occurredAt >= from && p.occurredAt <= to);
        },
        async setSources(userId, id, sources) {
          const p = pending.find((x) => x.id === id && x.userId === userId);
          if (p) p.sources = sources;
        },
        async create(data) {
          const id = `pe${++n}`;
          pending.push({ ...data, id, status: "PENDING" });
          return { id };
        },
      });
    },
  };
  const addUser = (userId: string) => {
    const { token, hash } = generateCaptureToken();
    tokens.set(`t-${userId}`, { id: `t-${userId}`, userId, tokenHash: hash, revokedAt: null, apiStart: null, apiCount: 0, lastUsedAt: null });
    return { token, row: tokens.get(`t-${userId}`)! };
  };
  return { repo, pending, addUser, locks: () => locks };
}

const body = (p: Record<string, unknown> = {}) => ({ source: "applepay", merchant: "Super 99", amount: "4.50", card: "Visa 1234", at: "2026-12-29T15:00:00Z", ...p });
const NOW = new Date("2026-12-29T15:01:00Z");

test("API: 202 crea; la misma compra otra vez se une (deduped)", async () => {
  const m = memoryRepo();
  const { token, row: t } = m.addUser("u1");
  const r1 = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body() }, NOW);
  assert.equal(r1.status, 202);
  assert.deepEqual(Object.keys(r1.body).sort(), ["deduped", "id", "status"]);
  assert.equal(r1.body.deduped, false);
  assert.equal(m.pending[0].cardLast4, "1234");
  assert.equal(m.pending[0].amountCents, 450);
  assert.equal(t.lastUsedAt, NOW);
  const r2 = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body({ amount: 4.5, at: "2026-12-29T15:06:00Z" }) }, NOW);
  assert.equal(r2.status, 202);
  assert.equal(r2.body.deduped, true);
  assert.equal(r2.body.id, r1.body.id);
  assert.equal(m.pending.length, 1);
});

test("API: Apple Pay + correo de la misma compra → una sola, con las dos vías", async () => {
  const m = memoryRepo();
  const { token } = m.addUser("u1");
  await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body() }, NOW);
  const r = await ingestCapture(m.repo, "u1", {
    source: "email",
    merchant: "SUPER 99 VIA ESPANA",
    amountCents: 450,
    currency: "USD",
    cardLast4: "1234",
    occurredAt: new Date("2026-12-29T15:04:00Z"),
  });
  assert.equal(r.deduped, true);
  assert.deepEqual(m.pending[0].sources, ["applepay", "email"]);
  assert.equal(m.pending[0].source, "applepay");
});

test("API: aislamiento — la compra igual de otro usuario no se une ni se ve", async () => {
  const m = memoryRepo();
  const a = m.addUser("uA");
  const b = m.addUser("uB");
  const ra = await handleApiCapture(m.repo, { authorization: `Bearer ${a.token}`, body: body() }, NOW);
  const rb = await handleApiCapture(m.repo, { authorization: `Bearer ${b.token}`, body: body() }, NOW);
  assert.equal(rb.body.deduped, false);
  assert.notEqual(ra.body.id, rb.body.id);
  assert.deepEqual(m.pending.map((p) => p.userId), ["uA", "uB"]);
  assert.notEqual(m.pending[0].fingerprint, m.pending[1].fingerprint);
});

test("API: clave ausente, inválida o revocada → 401 sin detalles y sin guardar", async () => {
  const m = memoryRepo();
  const { token, row } = m.addUser("u1");
  const other = generateCaptureToken().token;
  for (const authorization of [null, "", token, `Basic ${token}`, `Bearer ${other}`, "Bearer ivz_nada"]) {
    const r = await handleApiCapture(m.repo, { authorization, body: body() }, NOW);
    assert.equal(r.status, 401, String(authorization));
    assert.deepEqual(r.body, { error: "No autorizado" });
  }
  row.revokedAt = new Date();
  const r = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body() }, NOW);
  assert.equal(r.status, 401);
  assert.equal(m.pending.length, 0);
});

test("API: validación del cuerpo", async () => {
  const m = memoryRepo();
  const { token } = m.addUser("u1");
  const call = (b: unknown) => handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: b }, NOW);
  for (const bad of [null, "texto", {}, body({ source: "email" }), body({ amount: 0 }), body({ amount: "-3" }), body({ amount: 100000.01 }), body({ amount: "gratis" }), body({ merchant: "x".repeat(121) }), body({ amount: { v: 1 } })]) {
    assert.equal((await call(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(m.pending.length, 0);
  assert.equal((await call(body({ amount: 100000 }))).status, 202, "el máximo exacto vale");
  assert.equal((await call(body({ source: "Apple Pay", merchant: "", amount: "B/. 2.00", at: "ayer" }))).status, 202);
  const last = m.pending.at(-1)!;
  assert.equal(last.merchant, "Compra sin comercio");
  assert.equal(last.currency, "PAB");
  assert.equal(last.occurredAt, NOW, "fecha que no se entiende → hora de llegada");
});

test("API: límite de 60 por hora por clave → 429", async () => {
  const m = memoryRepo();
  const { token } = m.addUser("u1");
  const other = m.addUser("u2");
  for (let i = 0; i < CAPTURE_LIMIT_PER_HOUR; i++) {
    const r = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body({ amount: i + 1 }) }, NOW);
    assert.equal(r.status, 202, `captura ${i + 1}`);
  }
  const over = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body({ amount: 999 }) }, NOW);
  assert.equal(over.status, 429);
  assert.equal(m.pending.length, CAPTURE_LIMIT_PER_HOUR);
  const fromOther = await handleApiCapture(m.repo, { authorization: `Bearer ${other.token}`, body: body() }, NOW);
  assert.equal(fromOther.status, 202, "el límite es por clave, no global");
  const later = await handleApiCapture(m.repo, { authorization: `Bearer ${token}`, body: body({ amount: 999 }) }, new Date(NOW.getTime() + 3600_000));
  assert.equal(later.status, 202, "pasada la hora vuelve a aceptar");
});

// ─── Correo ────────────────────────────────────────────────────────────────

import { handleEmailCapture, validCaptureSecret, type EmailCaptureRepo } from "../lib/capture/email-service";

function emailRepo() {
  const m = memoryRepo();
  const aliases = new Map<string, { id: string; userId: string; revoked: boolean; unparsed: number }>();
  const codes: { userId: string; code: string; expiresAt: Date }[] = [];
  const repo: EmailCaptureRepo = {
    ...m.repo,
    async hitRate(id, kind, now) {
      return m.repo.hitRate(id, kind, now);
    },
    async findActiveByAlias(alias) {
      const a = aliases.get(alias);
      return a && !a.revoked ? { id: a.id, userId: a.userId } : null;
    },
    async incrementUnparsed(id) {
      for (const a of aliases.values()) if (a.id === id) a.unparsed++;
    },
    async saveForwardingCode(userId, code, expiresAt) {
      codes.push({ userId, code, expiresAt });
    },
  };
  const add = (userId: string, alias: string) => {
    const { row } = m.addUser(userId);
    aliases.set(alias, { id: row.id, userId, revoked: false, unparsed: 0 });
    return aliases.get(alias)!;
  };
  return { ...m, repo, add, codes };
}

const EMAIL_NOW = new Date("2026-12-29T03:00:00Z");
const bankEmail = (alias: string, extra: Record<string, unknown> = {}) => ({
  alias,
  from: "alertas@banco.example",
  subject: "Compra aprobada",
  text: "Compra con tarjeta terminada en 1234 en SUPER 99 por $4.50 el 28/12/2026 a las 21:58",
  ...extra,
});

test("correo: secreto en tiempo constante; sin secreto configurado nada pasa", async () => {
  const s = "s".repeat(40);
  assert.equal(await validCaptureSecret(s, s), true);
  assert.equal(await validCaptureSecret(s + "x", s), false);
  assert.equal(await validCaptureSecret(null, s), false);
  assert.equal(await validCaptureSecret(s, undefined), false);
  assert.equal(await validCaptureSecret("corto", "corto"), false, "secreto configurado demasiado corto");
});

test("correo: alias desconocido, mal formado o revocado → 404", async () => {
  const e = emailRepo();
  const a = e.add("u1", "abcdefghijklmnop");
  assert.equal((await handleEmailCapture(e.repo, bankEmail("zzzzzzzzzzzzzzzz"), EMAIL_NOW)).status, 404);
  assert.equal((await handleEmailCapture(e.repo, bankEmail("../etc"), EMAIL_NOW)).status, 404);
  a.revoked = true;
  assert.equal((await handleEmailCapture(e.repo, bankEmail("abcdefghijklmnop"), EMAIL_NOW)).status, 404);
  assert.equal(e.pending.length, 0);
});

test("correo: compra → pendiente solo con campos interpretados; alias sin distinguir mayúsculas", async () => {
  const e = emailRepo();
  e.add("u1", "abcdefghijklmnop");
  const r = await handleEmailCapture(e.repo, bankEmail("ABCDEFGHIJKLMNOP"), EMAIL_NOW);
  assert.equal(r.status, 202);
  assert.equal(r.body.kind, "expense");
  const p = e.pending[0];
  assert.deepEqual(Object.keys(p).sort(), ["amountCents", "cardLast4", "currency", "fingerprint", "id", "merchant", "merchantNorm", "occurredAt", "source", "sources", "status", "suggestedCategoryId", "userId"].sort());
  const stored = JSON.stringify(p);
  assert.ok(!stored.includes("terminada") && !stored.includes("alertas@") && !stored.includes("Compra aprobada"), "nada del texto original");
});

test("correo: no entendido → suma al contador y no guarda nada", async () => {
  const e = emailRepo();
  const a = e.add("u1", "abcdefghijklmnop");
  const r = await handleEmailCapture(e.repo, bankEmail("abcdefghijklmnop", { subject: "Hola", text: "Boletín sin montos" }), EMAIL_NOW);
  assert.deepEqual(r.body, { kind: "unparsed" });
  assert.equal(a.unparsed, 1);
  assert.equal(e.pending.length, 0);
});

test("correo: confirmación de Gmail guarda el código 24 h y no crea gasto", async () => {
  const e = emailRepo();
  e.add("u1", "abcdefghijklmnop");
  const r = await handleEmailCapture(
    e.repo,
    { alias: "abcdefghijklmnop", from: "Gmail <forwarding-noreply@google.com>", subject: "(#555123456) Gmail Forwarding Confirmation", text: "Confirmation code: 555123456. Pago de prueba $1.00" },
    EMAIL_NOW
  );
  assert.deepEqual(r.body, { kind: "gmail-code" });
  assert.equal(e.codes[0].code, "555123456");
  assert.equal(e.codes[0].expiresAt.getTime() - EMAIL_NOW.getTime(), 24 * 3600_000);
  assert.equal(e.pending.length, 0);
});

test("correo: Apple Pay + correo de la misma compra se unen; otro usuario no", async () => {
  const e = emailRepo();
  e.add("u1", "abcdefghijklmnop");
  e.add("u2", "qrstuvwxyz012345");
  await ingestCapture(e.repo, "u1", { source: "applepay", merchant: "Super 99", amountCents: 450, currency: "USD", cardLast4: "1234", occurredAt: new Date("2026-12-29T02:55:00Z") });
  const r1 = await handleEmailCapture(e.repo, bankEmail("abcdefghijklmnop"), EMAIL_NOW);
  assert.equal(r1.body.deduped, true);
  const r2 = await handleEmailCapture(e.repo, bankEmail("qrstuvwxyz012345"), EMAIL_NOW);
  assert.equal(r2.body.deduped, false);
  assert.equal(e.pending.length, 2);
  assert.deepEqual(e.pending[0].sources, ["applepay", "email"]);
});

test("correo: límite de 60 por hora por alias", async () => {
  const e = emailRepo();
  e.add("u1", "abcdefghijklmnop");
  for (let i = 0; i < 60; i++) {
    const r = await handleEmailCapture(e.repo, bankEmail("abcdefghijklmnop", { text: `Compra en KIOSKO por $${i + 1}.00` }), EMAIL_NOW);
    assert.equal(r.status, 202);
  }
  assert.equal((await handleEmailCapture(e.repo, bankEmail("abcdefghijklmnop"), EMAIL_NOW)).status, 429);
});

test("correo: cuerpo inválido → 400", async () => {
  const e = emailRepo();
  for (const bad of [null, "x", { alias: 5 }, { alias: "a".repeat(65) }]) {
    assert.equal((await handleEmailCapture(e.repo, bad, EMAIL_NOW)).status, 400, JSON.stringify(bad));
  }
});
