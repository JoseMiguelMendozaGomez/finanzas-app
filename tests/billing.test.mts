import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyPaddleSignature, subscriptionFields, userIdFromCustomData, type PaddleSubscription } from "@/lib/billing/paddle";
import { accessFor, daysLeft, freeTrialEnd } from "@/lib/billing/rules";
import { trialEndingEmail, trialEndingSoon } from "@/lib/billing/trial-ending";
import { paddleClientConfig, planOfPrice } from "@/lib/billing/config";
import { chargeNoticeEmail, chargeNoticeFor } from "@/lib/billing/charge-notice";
import { ANNUAL_PER_MONTH_LABEL, ANNUAL_SAVINGS_PERCENT } from "@/lib/billing/plan";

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

test("plan anual: precios de Paddle, ahorro y pantalla sin anual configurado", () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { PADDLE_CLIENT_TOKEN: "test_x", PADDLE_PRICE_ID: "pri_m", PADDLE_PRICE_ID_NO_TRIAL: "pri_mn" });
    delete process.env.PADDLE_PRICE_ID_ANNUAL;
    delete process.env.PADDLE_PRICE_ID_ANNUAL_NO_TRIAL;
    assert.equal(paddleClientConfig(true)?.annualPriceId, null);
    assert.equal(planOfPrice("pri_m"), "monthly");
    process.env.PADDLE_PRICE_ID_ANNUAL = "pri_a";
    assert.equal(paddleClientConfig(true)?.annualPriceId, "pri_a");
    assert.equal(paddleClientConfig(false)?.annualPriceId, null, "quien vuelve nunca recibe el precio con prueba");
    process.env.PADDLE_PRICE_ID_ANNUAL_NO_TRIAL = "pri_an";
    assert.equal(paddleClientConfig(false)?.annualPriceId, "pri_an");
    assert.equal(planOfPrice("pri_a"), "annual");
    assert.equal(planOfPrice("pri_an"), "annual");
    assert.equal(planOfPrice(null), "monthly");
  } finally {
    process.env = saved;
  }
  assert.equal(ANNUAL_PER_MONTH_LABEL, "$4.00");
  assert.equal(ANNUAL_SAVINGS_PERCENT, 33);
});

test("aviso antes del cobro anual: primer cobro, renovación, cancelada y fuera de fecha", () => {
  const now = new Date("2027-01-10T13:00:00Z");
  const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000);
  const s = (o: object) => ({ status: "trialing", trialEndsAt: null, currentPeriodEnd: null, cancelAt: null, ...o });
  assert.equal(chargeNoticeFor(s({ trialEndsAt: inHours(47) }), now)?.kind, "charge-first");
  assert.equal(chargeNoticeFor(s({ trialEndsAt: inHours(60) }), now), null, "aún falta");
  assert.equal(chargeNoticeFor(s({ trialEndsAt: inHours(-1) }), now), null, "ya pasó");
  assert.equal(chargeNoticeFor(s({ trialEndsAt: inHours(30), cancelAt: inHours(30) }), now), null, "canceló");
  assert.equal(chargeNoticeFor(s({ status: "active", currentPeriodEnd: inHours(24 * 6.5) }), now)?.kind, "charge-renewal");
  assert.equal(chargeNoticeFor(s({ status: "active", currentPeriodEnd: inHours(24 * 8) }), now), null);
  assert.equal(chargeNoticeFor(s({ status: "past_due", currentPeriodEnd: inHours(24) }), now), null);
  const mail = chargeNoticeEmail({ kind: "charge-first", chargeAt: new Date("2027-01-12T03:00:00Z") }, "https://x.test");
  assert.match(mail.subject, /11 de enero de 2027/, "fecha en hora de Panamá");
  assert.match(mail.html, /\$47\.99 USD/);
  assert.match(mail.html, /https:\/\/x\.test\/perfil\/suscripcion/);
});

test("prueba gratis sin tarjeta: inicio, fecha de lanzamiento, vigente, terminada y suscrito", () => {
  const D = 86_400_000;
  const created = new Date("2026-12-20T15:00:00Z");
  const since = new Date("2026-12-31T05:00:00Z");
  // Se registró antes del lanzamiento: su semana cuenta desde el lanzamiento.
  assert.equal(freeTrialEnd(created, 7, since).getTime(), since.getTime() + 7 * D);
  // Se registró después: cuenta desde su registro. Sin lanzamiento: desde el registro.
  const late = new Date("2027-01-02T12:00:00Z");
  assert.equal(freeTrialEnd(late, 7, since).getTime(), late.getTime() + 7 * D);
  assert.equal(freeTrialEnd(created, 7, null).getTime(), created.getTime() + 7 * D);

  const ends = new Date("2027-01-07T05:00:00Z");
  const during = accessFor({ enabled: true, exempt: false, sub: null, freeTrialEndsAt: ends, now: new Date("2027-01-05T12:00:00Z") });
  assert.equal(during.kind, "free_trial");
  assert.equal(during.canWrite, true);
  const after = accessFor({ enabled: true, exempt: false, sub: null, freeTrialEndsAt: ends, now: ends });
  assert.equal(after.kind, "trial_over");
  assert.equal(after.canWrite, false);
  // Una suscripción manda sobre la prueba gratis; exento sigue gratis.
  assert.equal(
    accessFor({ enabled: true, exempt: false, sub: { status: "active", trialEndsAt: null, currentPeriodEnd: null, cancelAt: null }, freeTrialEndsAt: ends, now: ends }).kind,
    "active",
  );
  assert.equal(accessFor({ enabled: true, exempt: true, sub: null, freeTrialEndsAt: ends, now: ends }).kind, "free");

  assert.equal(daysLeft(ends, new Date("2027-01-05T12:00:00Z")), 2);
  assert.equal(daysLeft(ends, new Date("2027-01-06T20:00:00Z")), 1);
  assert.equal(daysLeft(ends, new Date("2027-01-08T00:00:00Z")), 0);
});

test("aviso de fin de prueba gratis: ventana de 2 días y correo con lo anotado", () => {
  const ends = new Date("2027-01-07T05:00:00Z");
  assert.equal(trialEndingSoon(ends, new Date("2027-01-04T05:00:00Z")), false); // 3 días antes
  assert.equal(trialEndingSoon(ends, new Date("2027-01-05T06:00:00Z")), true);
  assert.equal(trialEndingSoon(ends, new Date("2027-01-07T05:00:00Z")), false); // ya terminó
  const withData = trialEndingEmail(ends, 12, "https://inverza.dev");
  assert.match(withData.subject, /termina el/);
  assert.match(withData.html, /12 movimientos/);
  assert.match(withData.html, /https:\/\/inverza\.dev\/suscripcion/);
  assert.match(withData.html, /no se cobra nada/);
  assert.match(trialEndingEmail(ends, 0, "https://x").html, /Todavía no anotaste/);
  assert.match(trialEndingEmail(ends, 1, "https://x").html, /1 movimiento</);
});
