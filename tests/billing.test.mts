import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyPaddleSignature, subscriptionFields, userIdFromCustomData, type PaddleSubscription } from "@/lib/billing/paddle";
import { accessFor } from "@/lib/billing/rules";

const SECRET = "pdl_ntfset_prueba_local";
const sign = (ts: number, body: string, secret = SECRET) =>
  `ts=${ts};h1=${createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex")}`;

test("firma de Paddle: válida, alterada, vieja, secreto equivocado y varias h1", async () => {
  const body = JSON.stringify({ event_type: "subscription.created", data: { id: "sub_1" } });
  const now = 1_800_000_000;
  assert.equal(await verifyPaddleSignature(body, sign(now, body), SECRET, now), true);
  assert.equal(await verifyPaddleSignature(body + " ", sign(now, body), SECRET, now), false, "cuerpo alterado");
  assert.equal(await verifyPaddleSignature(body, sign(now - 600, body), SECRET, now), false, "más de 5 minutos");
  assert.equal(await verifyPaddleSignature(body, sign(now, body, "otro"), SECRET, now), false, "otro secreto");
  assert.equal(await verifyPaddleSignature(body, null, SECRET, now), false, "sin cabecera");
  assert.equal(await verifyPaddleSignature(body, "ts=abc;h1=00", SECRET, now), false, "basura");
  const rotating = `ts=${now};h1=deadbeef;h1=${sign(now, body).split("h1=")[1]}`;
  assert.equal(await verifyPaddleSignature(body, rotating, SECRET, now), true, "rotación de secreto");
});

const base: PaddleSubscription = {
  id: "sub_01",
  status: "trialing",
  customer_id: "ctm_01",
  updated_at: "2026-12-28T15:00:00Z",
  next_billed_at: "2026-12-31T15:00:00Z",
  custom_data: { userId: "user_1" },
  current_billing_period: { starts_at: "2026-12-28T15:00:00Z", ends_at: "2026-12-31T15:00:00Z" },
  scheduled_change: null,
  items: [{ price: { id: "pri_01" }, trial_dates: { starts_at: "2026-12-28T15:00:00Z", ends_at: "2026-12-31T15:00:00Z" } }],
};

test("suscripción de Paddle → fila: prueba, cancelación programada y usuario", () => {
  const f = subscriptionFields(base);
  assert.equal(f.status, "trialing");
  assert.equal(f.priceId, "pri_01");
  assert.equal(f.trialEndsAt?.toISOString(), "2026-12-31T15:00:00.000Z");
  assert.equal(f.cancelAt, null);
  assert.equal(f.paddleUpdatedAt.toISOString(), "2026-12-28T15:00:00.000Z");

  const canceling = subscriptionFields({
    ...base,
    status: "active",
    items: [{ price: { id: "pri_01" } }],
    scheduled_change: { action: "cancel", effective_at: "2027-01-31T15:00:00Z" },
  });
  assert.equal(canceling.cancelAt?.toISOString(), "2027-01-31T15:00:00.000Z");
  assert.equal(canceling.trialEndsAt, null, "activa sin fechas de prueba");

  const paused = subscriptionFields({ ...base, scheduled_change: { action: "pause", effective_at: "2027-01-31T15:00:00Z" } });
  assert.equal(paused.cancelAt, null, "pausa no es cancelación");

  assert.equal(userIdFromCustomData(base), "user_1");
  assert.equal(userIdFromCustomData({ ...base, custom_data: null }), null);
  assert.equal(userIdFromCustomData({ ...base, custom_data: { userId: 5 } }), null);
});

test("acceso: cobros apagados, fundador, sin suscripción, prueba, activa, pago pendiente y terminada", () => {
  const sub = (status: string) => ({ status, trialEndsAt: null, currentPeriodEnd: null, cancelAt: null });
  assert.deepEqual(accessFor({ enabled: false, exempt: false, sub: null }), { kind: "free", canWrite: true });
  assert.equal(accessFor({ enabled: true, exempt: true, sub: null }).kind, "free");
  const none = accessFor({ enabled: true, exempt: false, sub: null });
  assert.equal(none.kind, "none");
  assert.equal(none.canWrite, false);
  assert.equal(accessFor({ enabled: true, exempt: false, sub: sub("trialing") }).canWrite, true);
  assert.equal(accessFor({ enabled: true, exempt: false, sub: sub("active") }).kind, "active");
  assert.equal(accessFor({ enabled: true, exempt: false, sub: sub("past_due") }).canWrite, true);
  for (const s of ["canceled", "paused", "algo-raro"]) {
    const a = accessFor({ enabled: true, exempt: false, sub: sub(s) });
    assert.equal(a.kind, "ended", s);
    assert.equal(a.canWrite, false, s);
  }
});
