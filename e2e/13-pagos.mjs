// Pagos con Paddle, de punta a punta, sin salir de la máquina:
// - un «Paddle falso» en 127.0.0.1:8791 hace de API (transacciones, cancelar, reanudar, portal);
// - se reemplaza paddle.js del CDN por uno falso que llama a ese servidor y avisa «checkout.completed»;
// - los webhooks se firman aquí con el mismo secreto que tiene el servidor.
// El servidor de la app debe correr con:
//   BILLING_ENABLED=true PADDLE_API_BASE=http://127.0.0.1:8791 PADDLE_API_KEY=test_e2e
//   PADDLE_WEBHOOK_SECRET=$E2E_PADDLE_SECRET PADDLE_CLIENT_TOKEN=test_e2e
//   PADDLE_PRICE_ID=pri_e2etrial PADDLE_PRICE_ID_NO_TRIAL=pri_e2enotrial
//   PADDLE_PRICE_ID_ANNUAL=pri_e2eannual PADDLE_PRICE_ID_ANNUAL_NO_TRIAL=pri_e2eannualnotrial
//   CRON_SECRET=$E2E_CRON_SECRET   (y sin RESEND_API_KEY: los correos salen en la consola)
import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { BASE, OUT, PASSWORD, Suite, db, expect, launch, newContext, addTx, deleteAccountViaUI, healthCheck, uniqueEmail, watch } from "./lib.mjs";

const SECRET = process.env.E2E_PADDLE_SECRET;
if (!SECRET) throw new Error("Falta E2E_PADDLE_SECRET");
const FAKE_PORT = 8791;
const FAKE = `http://127.0.0.1:${FAKE_PORT}`;

// ── Paddle falso ─────────────────────────────────────────────────────────────
const subs = new Map(); // id → suscripción (forma de Paddle)
const txns = new Map(); // id → { subscription_id, custom_data }
const calls = []; // { method, path, body, auth }
const rid = (p) => `${p}_${crypto.randomBytes(10).toString("hex")}`;
const iso = (ms) => new Date(ms).toISOString();
const DAY = 86_400_000;

function touch(sub) {
  // updated_at siempre crece (el servidor ignora avisos más viejos).
  sub.updated_at = iso(Math.max(Date.now(), Date.parse(sub.updated_at || 0) + 1000));
  return sub;
}

const fake = http.createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send(204, {});
  let raw = "";
  for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : null;
  const url = new URL(req.url, FAKE);
  calls.push({ method: req.method, path: url.pathname, body, auth: req.headers.authorization ?? null });

  if (req.method === "POST" && url.pathname === "/e2e/checkout") {
    const trial = ["pri_e2etrial", "pri_e2eannual"].includes(body.priceId);
    const annual = body.priceId.startsWith("pri_e2eannual");
    const now = Date.now();
    const end = now + (trial ? 3 : annual ? 365 : 30) * DAY;
    const sub = {
      id: rid("sub"),
      status: trial ? "trialing" : "active",
      customer_id: rid("ctm"),
      updated_at: iso(now),
      next_billed_at: iso(end),
      custom_data: { userId: body.userId },
      current_billing_period: { starts_at: iso(now), ends_at: iso(end) },
      scheduled_change: null,
      items: [{ price: { id: body.priceId }, trial_dates: trial ? { starts_at: iso(now), ends_at: iso(end) } : null }],
    };
    subs.set(sub.id, sub);
    const txn = rid("txn");
    txns.set(txn, { id: txn, subscription_id: sub.id, custom_data: { userId: body.userId } });
    return send(200, { transaction_id: txn, subscription_id: sub.id });
  }
  if (req.headers.authorization !== "Bearer test_e2e") return send(401, { error: "auth" });

  let m;
  if (req.method === "GET" && (m = url.pathname.match(/^\/transactions\/(txn_\w+)$/))) {
    const t = txns.get(m[1]);
    return t ? send(200, { data: t }) : send(404, {});
  }
  if (req.method === "GET" && (m = url.pathname.match(/^\/subscriptions\/(sub_\w+)$/))) {
    const s = subs.get(m[1]);
    return s ? send(200, { data: s }) : send(404, {});
  }
  if (req.method === "POST" && (m = url.pathname.match(/^\/subscriptions\/(sub_\w+)\/cancel$/))) {
    const s = subs.get(m[1]);
    if (!s) return send(404, {});
    if (body?.effective_from === "immediately") {
      s.status = "canceled";
      s.scheduled_change = null;
    } else {
      s.scheduled_change = { action: "cancel", effective_at: s.current_billing_period.ends_at };
    }
    return send(200, { data: touch(s) });
  }
  if (req.method === "PATCH" && (m = url.pathname.match(/^\/subscriptions\/(sub_\w+)$/))) {
    const s = subs.get(m[1]);
    if (!s) return send(404, {});
    if (body && "scheduled_change" in body) s.scheduled_change = body.scheduled_change;
    return send(200, { data: touch(s) });
  }
  if (req.method === "POST" && (m = url.pathname.match(/^\/customers\/(ctm_\w+)\/portal-sessions$/))) {
    const id = body.subscription_ids[0];
    return send(200, {
      data: {
        urls: {
          general: { overview: `${FAKE}/portal/overview` },
          subscriptions: [{ id, update_subscription_payment_method: `${FAKE}/portal/payment`, cancel_subscription: `${FAKE}/portal/cancel` }],
        },
      },
    });
  }
  if (req.method === "GET" && url.pathname.startsWith("/portal/")) {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(`<h1>Portal falso ${url.pathname}</h1>`);
  }
  send(404, { error: "no" });
});
await new Promise((r) => fake.listen(FAKE_PORT, "127.0.0.1", r));

// paddle.js falso: abre «el pago», pide al Paddle falso una suscripción y avisa que terminó.
const FAKE_PADDLE_JS = `window.Paddle={Environment:{set:function(e){window.__paddleEnv=e}},Initialize:function(o){window.__paddleInit=o},
Checkout:{open:function(o){window.__paddleOpen=o;fetch("${FAKE}/e2e/checkout",{method:"POST",headers:{"content-type":"application/json"},
body:JSON.stringify({priceId:o.items[0].priceId,email:o.customer.email,userId:o.customData.userId})}).then(function(r){return r.json()})
.then(function(j){setTimeout(function(){window.__paddleInit.eventCallback({name:"checkout.completed",data:{transaction_id:j.transaction_id}})},300)})},close:function(){}}};`;
async function fakePaddleJs(ctx) {
  await ctx.route("https://cdn.paddle.com/paddle/v2/paddle.js", (route) =>
    route.fulfill({ status: 200, contentType: "application/javascript", body: FAKE_PADDLE_JS }),
  );
}

// ── Webhooks firmados ────────────────────────────────────────────────────────
async function webhook(eventType, sub, { secret = SECRET, ts = Math.floor(Date.now() / 1000) } = {}) {
  const body = JSON.stringify({ event_id: rid("evt"), event_type: eventType, occurred_at: iso(Date.now()), data: sub });
  const h1 = crypto.createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  return fetch(BASE + "/api/paddle/webhook", { method: "POST", headers: { "content-type": "application/json", "paddle-signature": `ts=${ts};h1=${h1}` }, body });
}

async function registerToPaywall(page, email = uniqueEmail("pago")) {
  await page.goto(BASE + "/registro", { waitUntil: "domcontentloaded" });
  await page.fill("#name", "Prueba Pagos");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.fill("#confirmPassword", PASSWORD);
  await page.locator('input[name="acceptTerms"]').check();
  await Promise.all([page.waitForURL("**/suscripcion", { timeout: 30000 }), page.locator('form button[type="submit"]').click()]);
  return email;
}

const shot = (page, name) => page.screenshot({ path: path.join(OUT, "capturas", `pagos-${name}.png`), fullPage: true });

const s = new Suite("pagos");
const browser = await launch();
const D = await db();
const userIdOf = async (email) => (await D.q(`select id from "User" where email = $1`, [email]))[0]?.id;
const subOf = async (userId) => (await D.q(`select * from "Subscription" where "userId" = $1`, [userId]))[0];

// ── 1. Páginas públicas (lo que revisa Paddle) ───────────────────────────────
for (const vp of ["escritorio", "movil"]) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, s, vp);
  await s.check("/precios muestra precio, prueba, renovación y enlaces legales", async () => {
    const r = await page.goto(BASE + "/precios", { waitUntil: "load" });
    expect(r.status() === 200, `status ${r.status()}`);
    const t = await page.locator("main").innerText();
    for (const want of ["$5.99", "$47.99", "ahorras 33%", "se renueva cada año", "3 DÍAS GRATIS", "Se renueva cada mes", "Paddle", "Cancela"]) expect(t.includes(want), `falta «${want}»`);
    for (const href of ["/terminos#suscripcion", "/reembolsos", "/privacidad"]) expect((await page.locator(`a[href="${href}"]`).count()) > 0, `sin enlace ${href}`);
    await healthCheck(page, s, vp, "/precios");
    await shot(page, `precios-${vp}`);
  }, { page, vp });
  await s.check("/reembolsos y términos de suscripción con Paddle como Merchant of Record", async () => {
    let r = await page.goto(BASE + "/reembolsos", { waitUntil: "load" });
    expect(r.status() === 200, `reembolsos ${r.status()}`);
    expect((await page.locator("main").innerText()).includes("14 días"), "sin plazo de 14 días");
    await healthCheck(page, s, vp, "/reembolsos");
    r = await page.goto(BASE + "/terminos#suscripcion", { waitUntil: "load" });
    const t = await page.locator("#suscripcion").innerText();
    for (const want of ["Paddle.com", "Merchant of Record", "automáticamente cada mes", "Cuentas fundadoras"]) expect(t.includes(want), `términos sin «${want}»`);
    const liability = await page.locator("#responsabilidad").innerText();
    expect(!liability.includes("hoy, cero"), "sigue diciendo que es gratis");
  }, { page, vp });
  await s.check("Portada: CTA de prueba, sin «gratis durante el lanzamiento» y enlaces a Precios/Reembolsos", async () => {
    await page.goto(BASE + "/", { waitUntil: "load" });
    const t = await page.locator("body").innerText();
    expect(t.includes("Probar 3 días gratis"), "sin CTA de prueba");
    expect(!/lanzamiento/i.test(t), "aún dice «lanzamiento»");
    expect((await page.locator('footer a[href="/precios"]').count()) === 1, "pie sin Precios");
    expect((await page.locator('footer a[href="/reembolsos"]').count()) === 1, "pie sin Reembolsos");
  }, { page, vp });
  await ctx.close();
}

// ── 2. Cuenta nueva: pantalla de prueba, pago, uso, portal, cancelar, reanudar ─
const ctx = await newContext(browser, "escritorio");
await fakePaddleJs(ctx);
const page = await ctx.newPage();
watch(page, s, "escritorio", [/127\.0\.0\.1:8791/]);
let A, aId, aSub;

await s.check("Registro → pantalla de suscripción con aviso claro antes de pagar", async () => {
  A = await registerToPaywall(page);
  aId = await userIdOf(A);
  const disc = await page.locator("[data-disclosure]").innerText();
  expect(disc.includes("Hoy no pagas nada") && disc.includes("$5.99") && disc.includes("hasta que canceles"), `aviso: ${disc}`);
  expect((await page.locator("[data-checkout]").innerText()).includes("Empezar 3 días gratis"), "botón");
  await healthCheck(page, s, "escritorio", "/suscripcion");
}, { page });

await s.check("Sin suscripción no entra al dashboard ni a /anotar", async () => {
  for (const p of ["/dashboard", "/anotar", "/perfil"]) {
    await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/suscripcion", { timeout: 15000 });
  }
}, { page });

await s.check("Pagar (Paddle falso) → prueba activa y entra al dashboard", async () => {
  await Promise.all([page.waitForURL("**/dashboard?bienvenida=1", { timeout: 30000 }), page.locator("[data-checkout]").click()]);
  const open = calls.find((c) => c.path === "/e2e/checkout");
  expect(open?.body.priceId === "pri_e2etrial", `precio ${open?.body.priceId}`);
  expect(open?.body.email === A && open?.body.userId === aId, "email/userId del pago");
  expect((await page.evaluate(() => window.__paddleEnv)) === "sandbox", "entorno sandbox");
  expect((await page.evaluate(() => window.__paddleOpen.settings.locale)) === "es", "idioma");
  aSub = await subOf(aId);
  expect(aSub?.status === "trialing", `estado ${aSub?.status}`);
  expect(calls.some((c) => c.path.startsWith("/transactions/") && c.auth === "Bearer test_e2e"), "el servidor no confirmó con Paddle");
}, { page });

await s.check("En prueba: sin franjas de cobro/cancelar en el dashboard y puede anotar", async () => {
  await page.goto(BASE + "/dashboard", { waitUntil: "load" });
  expect((await page.locator("[data-billing-notice]").count()) === 0, "hay franja de cobro en prueba");
  await addTx(page, { amount: 4.25, description: "Café prueba" });
  const [{ n }] = await D.q(`select count(*)::int n from "Transaction" where "userId" = $1`, [aId]);
  expect(n === 1, `movimientos ${n}`);
}, { page });

await s.check("Perfil → Suscripción: prueba gratis, fecha de inicio del plan y cancelar discreto", async () => {
  await page.goto(BASE + "/perfil", { waitUntil: "load" });
  await page.locator("[data-link-suscripcion]").click();
  await page.waitForURL("**/perfil/suscripcion");
  const box = await page.locator("[data-subscription-status]").innerText();
  expect(box.includes("PRUEBA GRATIS") && box.includes("Tu plan empieza el"), box);
  const cls = await page.locator("[data-cancel-link]").getAttribute("class");
  expect(/text-xs/.test(cls), "el enlace de cancelar no es discreto");
  await healthCheck(page, s, "escritorio", "/perfil/suscripcion");
}, { page });

await s.check("Cambiar tarjeta abre el portal de Paddle", async () => {
  await Promise.all([page.waitForURL(`${FAKE}/portal/payment`, { timeout: 15000 }), page.locator('[data-portal="payment"]').click()]);
  expect(calls.some((c) => /portal-sessions$/.test(c.path)), "sin sesión de portal");
  await page.goto(BASE + "/perfil/suscripcion", { waitUntil: "load" });
}, { page });

await s.check("Cancelar: «antes de irte» con sus números, motivo y cancelación al final del periodo", async () => {
  await page.locator("[data-cancel-link]").click();
  await page.waitForURL("**/perfil/suscripcion/cancelar");
  const t = await page.locator("main").innerText();
  expect(t.includes("Antes de irte") && t.includes("movimientos anotados"), "sin pantalla de retención");
  expect((await page.locator("[data-keep]").innerText()).includes("Seguir con Inverza"), "sin opción de seguir");
  await healthCheck(page, s, "escritorio", "/perfil/suscripcion/cancelar");
  await page.getByLabel("Me sale caro").check();
  await Promise.all([page.waitForURL("**/perfil/suscripcion", { timeout: 15000 }), page.locator("[data-confirm-cancel]").click()]);
  await page.waitForSelector("[data-resume]");
  const cancelCall = calls.find((c) => /\/cancel$/.test(c.path));
  expect(cancelCall?.body.effective_from === "next_billing_period", "no fue al final del periodo");
  const row = await subOf(aId);
  expect(row.cancelAt && row.cancelReason === "caro", `fila ${row.cancelAt} ${row.cancelReason}`);
  expect((await page.locator("[data-subscription-status]").innerText()).includes("TERMINA EL"), "sin fecha de fin");
  expect((await page.locator("[data-cancel-link]").count()) === 0, "sigue el enlace de cancelar");
}, { page });

await s.check("Se arrepiente: «Seguir con Inverza» quita la cancelación", async () => {
  await page.locator("[data-resume]").click();
  await page.waitForSelector("[data-cancel-link]", { timeout: 15000 });
  expect(calls.some((c) => c.method === "PATCH" && c.body?.scheduled_change === null), "sin PATCH");
  const row = await subOf(aId);
  expect(row.cancelAt === null && row.cancelReason === null, "la fila sigue cancelada");
}, { page });

// ── 3. Webhooks ──────────────────────────────────────────────────────────────
const sub = subs.get(aSub.paddleSubscriptionId);
await s.check("Webhook con firma mala o vieja → 401 y no cambia nada", async () => {
  let r = await webhook("subscription.canceled", { ...sub, status: "canceled" }, { secret: "otro" });
  expect(r.status === 401, `firma mala ${r.status}`);
  r = await webhook("subscription.canceled", { ...sub, status: "canceled" }, { ts: Math.floor(Date.now() / 1000) - 3600 });
  expect(r.status === 401, `vieja ${r.status}`);
  expect((await subOf(aId)).status === "trialing", "cambió");
});

await s.check("Webhook past_due → franja «actualiza tu tarjeta» y aún puede anotar", async () => {
  sub.status = "past_due";
  touch(sub);
  const r = await webhook("subscription.past_due", sub);
  expect(r.status === 200, `status ${r.status}`);
  await page.goto(BASE + "/dashboard", { waitUntil: "load" });
  expect((await page.locator('[data-billing-notice="past_due"]').count()) === 1, "sin franja past_due");
}, { page });

await s.check("Aviso viejo que llega tarde se ignora", async () => {
  const old = { ...sub, status: "active", updated_at: iso(Date.parse(sub.updated_at) - 60_000) };
  const r = await webhook("subscription.updated", old);
  expect(r.status === 200, `status ${r.status}`);
  expect((await subOf(aId)).status === "past_due", "lo aplicó");
});

await s.check("Webhook canceled → solo lectura: franja, no guarda y avisa", async () => {
  sub.status = "canceled";
  touch(sub);
  await webhook("subscription.canceled", sub);
  await page.goto(BASE + "/dashboard", { waitUntil: "load" });
  expect((await page.locator('[data-billing-notice="ended"]').count()) === 1, "sin franja de terminada");
  await addTx(page, { amount: 9.99, description: "No debería guardarse" });
  const [{ n }] = await D.q(`select count(*)::int n from "Transaction" where "userId" = $1`, [aId]);
  expect(n === 1, `se guardó igual (${n})`);
  expect((await page.locator("body").innerText()).includes("Tu suscripción no está activa"), "sin mensaje de solo lectura");
  await page.goto(BASE + "/reportes", { waitUntil: "load" });
  expect(page.url().includes("/reportes"), "no puede ver sus reportes");
}, { page });

await s.check("Reactivar: precio sin prueba, aviso de cobro hoy y vuelve a anotar", async () => {
  await page.goto(BASE + "/suscripcion", { waitUntil: "load" });
  const disc = await page.locator("[data-disclosure]").innerText();
  expect(disc.includes("hoy"), `aviso ${disc}`);
  expect((await page.locator("[data-checkout]").innerText()).includes("Reactivar"), "botón");
  await Promise.all([page.waitForURL("**/dashboard?bienvenida=1", { timeout: 30000 }), page.locator("[data-checkout]").click()]);
  const last = calls.filter((c) => c.path === "/e2e/checkout").at(-1);
  expect(last.body.priceId === "pri_e2enotrial", `precio ${last.body.priceId}`);
  expect((await subOf(aId)).status === "active", "no quedó activa");
  expect((await D.q(`select count(*)::int n from "Subscription" where "userId" = $1`, [aId]))[0].n === 1, "más de una fila");
}, { page });

await s.check("Borrar la cuenta cancela en Paddle ya mismo", async () => {
  const before = calls.length;
  await deleteAccountViaUI(page, A);
  const c = calls.slice(before).find((x) => /\/cancel$/.test(x.path));
  expect(c?.body.effective_from === "immediately", "no canceló al borrar");
  expect(!(await userIdOf(A)), "la cuenta sigue");
  expect((await D.q(`select count(*)::int n from "Subscription" where "userId" = $1`, [aId]))[0].n === 0, "quedó la suscripción");
}, { page });
await ctx.close();

// ── 3b. Plan anual: elegirlo, aviso antes del cobro y reactivar ──────────────
{
  const c = await newContext(browser, "movil");
  await fakePaddleJs(c);
  const p = await c.newPage();
  watch(p, s, "movil", [/127\.0\.0\.1:8791/]);
  let email, id, row;
  const lastPrice = () => calls.filter((x) => x.path === "/e2e/checkout").at(-1).body.priceId;
  const cron = () =>
    fetch(BASE + "/api/cron/reminder-notifications", { headers: { authorization: `Bearer ${process.env.E2E_CRON_SECRET}` } }).then((r) => r.json());
  const logs = async () => (await D.q(`select kind from "NotificationLog" where "userId" = $1 order by "createdAt"`, [id])).map((x) => x.kind);

  await s.check("Anual: empieza en mensual; al elegir anual el aviso dice $47.99 y cada año", async () => {
    email = await registerToPaywall(p);
    id = await userIdOf(email);
    expect(await p.locator('[data-plan="monthly"] input').isChecked(), "no empieza en mensual");
    await p.locator('[data-plan="annual"]').click();
    const d = await p.locator("[data-disclosure]").innerText();
    expect(d.includes("$47.99") && d.includes("cada año") && d.includes("Te avisamos por correo") && !d.includes("$5.99"), d);
    await healthCheck(p, s, "movil", "/suscripcion anual");
    await shot(p, "suscripcion-anual-movil");
  }, { page: p, vp: "movil" });
  await s.check("Anual: paga el precio anual con prueba y Perfil lo muestra", async () => {
    await Promise.all([p.waitForURL("**/dashboard?bienvenida=1", { timeout: 30000 }), p.locator("[data-checkout]").click()]);
    expect(lastPrice() === "pri_e2eannual", lastPrice());
    row = await subOf(id);
    await p.goto(BASE + "/perfil/suscripcion", { waitUntil: "load" });
    const t = await p.locator("[data-subscription-status]").innerText();
    expect(t.includes("Inverza anual") && t.includes("$47.99 USD / año") && !t.includes("$5.99"), t);
    await healthCheck(p, s, "movil", "/perfil/suscripcion anual");
    await shot(p, "perfil-anual-movil");
  }, { page: p, vp: "movil" });
  await s.check("Anual: el correo sale una sola vez por cobro, y no a quien canceló", async () => {
    await cron();
    expect((await logs()).length === 0, "avisó con 3 días de anticipación");
    const soon = new Date(Date.now() + 30 * 3_600_000);
    await D.q(`update "Subscription" set "trialEndsAt" = $2, "cancelAt" = $2 where "userId" = $1`, [id, soon]);
    await cron();
    expect((await logs()).length === 0, "avisó a quien canceló");
    await D.q(`update "Subscription" set "cancelAt" = null where "userId" = $1`, [id]);
    const [a, b] = [await cron(), await cron()];
    expect(a.chargesSent === 1 && b.chargesSent === 0, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
    const sixDays = new Date(Date.now() + 6 * DAY);
    await D.q(`update "Subscription" set status = 'active', "trialEndsAt" = null, "currentPeriodEnd" = $2 where "userId" = $1`, [id, sixDays]);
    await cron();
    expect((await logs()).join() === "charge-first,charge-renewal", (await logs()).join());
    await D.q(`update "Subscription" set "priceId" = 'pri_e2etrial', "currentPeriodEnd" = $2 where "userId" = $1`, [id, new Date(Date.now() + 5 * DAY)]);
    await cron();
    expect((await logs()).length === 2, "avisó a un plan mensual");
  }, { page: p, vp: "movil" });
  await s.check("Anual: reactivar cobra el anual sin prueba", async () => {
    const x = subs.get(row.paddleSubscriptionId);
    x.status = "canceled";
    touch(x);
    await webhook("subscription.canceled", x);
    await p.goto(BASE + "/suscripcion", { waitUntil: "load" });
    await p.locator('[data-plan="annual"]').click();
    const d = await p.locator("[data-disclosure]").innerText();
    expect(d.includes("Se cobran $47.99 USD hoy"), d);
    expect((await p.locator("[data-checkout]").innerText()).includes("$47.99/año"), "botón");
    await Promise.all([p.waitForURL("**/dashboard?bienvenida=1", { timeout: 30000 }), p.locator("[data-checkout]").click()]);
    expect(lastPrice() === "pri_e2eannualnotrial", lastPrice());
    await deleteAccountViaUI(p, email);
  }, { page: p, vp: "movil" });
  await c.close();
}

// ── 4. Fundador: gratis, sin pantalla de pago ────────────────────────────────
{
  const c2 = await newContext(browser, "escritorio");
  const p2 = await c2.newPage();
  await s.check("Cuenta fundadora entra gratis y Perfil lo dice", async () => {
    const B = await registerToPaywall(p2);
    await D.q(`update "User" set "billingExempt" = true where email = $1`, [B]);
    await p2.goto(BASE + "/dashboard", { waitUntil: "load" });
    expect(p2.url().includes("/dashboard"), `fue a ${p2.url()}`);
    await p2.goto(BASE + "/perfil/suscripcion", { waitUntil: "load" });
    expect((await p2.locator("main").innerText()).includes("Tienes Inverza gratis"), "no dice gratis");
    await deleteAccountViaUI(p2, B);
  }, { page: p2 });
  await c2.close();
}

// ── 5. Celular: capturas de cada pantalla ────────────────────────────────────
{
  const c3 = await newContext(browser, "movil");
  await fakePaddleJs(c3);
  const p3 = await c3.newPage();
  watch(p3, s, "movil", [/127\.0\.0\.1:8791/]);
  await s.check("Celular: pantalla de prueba, perfil, cancelar y franjas sin desbordes", async () => {
    const C = await registerToPaywall(p3);
    const cId = await userIdOf(C);
    await healthCheck(p3, s, "movil", "/suscripcion");
    await shot(p3, "suscripcion-movil");
    await Promise.all([p3.waitForURL("**/dashboard?bienvenida=1", { timeout: 30000 }), p3.locator("[data-checkout]").click()]);
    await p3.goto(BASE + "/perfil/suscripcion", { waitUntil: "load" });
    await healthCheck(p3, s, "movil", "/perfil/suscripcion");
    await shot(p3, "perfil-suscripcion-movil");
    await p3.goto(BASE + "/perfil/suscripcion/cancelar", { waitUntil: "load" });
    await healthCheck(p3, s, "movil", "/perfil/suscripcion/cancelar");
    await shot(p3, "cancelar-movil");
    const cs = subs.get((await subOf(cId)).paddleSubscriptionId);
    cs.status = "past_due";
    touch(cs);
    await webhook("subscription.past_due", cs);
    await p3.goto(BASE + "/dashboard", { waitUntil: "load" });
    await shot(p3, "franja-pago-pendiente-movil");
    cs.status = "canceled";
    touch(cs);
    await webhook("subscription.canceled", cs);
    await p3.goto(BASE + "/dashboard", { waitUntil: "load" });
    await healthCheck(p3, s, "movil", "/dashboard terminada");
    await shot(p3, "franja-terminada-movil");
    await deleteAccountViaUI(p3, C);
  }, { page: p3, vp: "movil" });
  await c3.close();
}

// ── Sin pagar (solo ve la pantalla de suscripción) también puede borrar su cuenta ──
{
  const c4 = await newContext(browser, "movil");
  const p4 = await c4.newPage();
  watch(p4, s, "movil", [/127\.0\.0\.1:8791/]);
  await s.check("Sin suscripción puede eliminar su cuenta desde /suscripcion", async () => {
    const E = await registerToPaywall(p4);
    expect(await userIdOf(E), "no se creó");
    await p4.locator("[data-delete-account] summary").click();
    await p4.getByRole("button", { name: "Eliminar mi cuenta" }).click();
    await p4.locator("#deleteAccountPassword").fill(PASSWORD);
    await shot(p4, "suscripcion-eliminar-movil");
    await Promise.all([p4.waitForURL("**/?cuenta=eliminada", { timeout: 30000 }), p4.getByRole("button", { name: "Sí, eliminar mi cuenta" }).click()]);
    expect(!(await userIdOf(E)), "la cuenta sigue en la base");
  }, { page: p4, vp: "movil" });
  await c4.close();
}

await D.end();
await browser.close();
fake.close();
s.save();
