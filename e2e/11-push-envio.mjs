// Notificaciones push, parte 2: cron protegido, anti-duplicados, botón de prueba con límite,
// avisos de presupuesto al anotar un gasto, limpieza de suscripciones que fallan y borrado en cascada.
// El envío real no sale de la máquina: las suscripciones apuntan a https://127.0.0.1:9 (cerrado),
// así se prueba todo el camino menos la entrega al teléfono.
import fs from "node:fs";
import crypto from "node:crypto";
import { BASE, Suite, db, expect, launch, newContext, register, deleteAccountViaUI, addTx } from "./lib.mjs";

const ENV = process.env.E2E_PUSH_ENV;
const LOG = process.env.E2E_SERVER_LOG;
if (!ENV || !LOG) throw new Error("Faltan E2E_PUSH_ENV y E2E_SERVER_LOG");
const env = Object.fromEntries(fs.readFileSync(ENV, "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));

const s = new Suite("push-envio");
const browser = await launch();
const D = await db();
const logStart = fs.statSync(LOG).size;

// Zona donde AHORA son las 9 (Etc/GMT-3 = UTC+3).
const utcHour = new Date().getUTCHours();
let offset = (9 - utcHour + 24) % 24;
if (offset > 14) offset -= 24;
const TZ = offset === 0 ? "Etc/GMT" : `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}`;
const local = new Date(Date.now() + offset * 3600_000);
const ymd = (d) => d.toISOString().slice(0, 10);
const plusDays = (n) => new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + n));

const p256dh = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
const P256DH = Buffer.concat([Buffer.from([4]), Buffer.from(p256dh.x, "base64url"), Buffer.from(p256dh.y, "base64url")]).toString("base64url");
const ENDPOINT = `https://127.0.0.1:9/e2e-push-${Date.now()}`;

const cron = (auth) => fetch(BASE + "/api/cron/push", { headers: auth ? { authorization: auth } : {} });

const ctx = await newContext(browser, "escritorio");
const page = await ctx.newPage();
const A = await register(page);
const [{ id: userId }] = await D.q(`select id from "User" where email = $1`, [A.email]);
await D.q(`update "User" set "timeZone" = $2 where id = $1`, [userId, TZ]);
await D.q(
  `insert into "PushSubscription" (id, "userId", endpoint, p256dh, auth) values ($1, $2, $3, $4, $5)`,
  ["e2esub" + Date.now(), userId, ENDPOINT, P256DH, crypto.randomBytes(16).toString("base64url")]
);
// Recordatorio que vence mañana (hora local) y tarjeta con pago en 3 días.
await D.q(`insert into "Reminder" (id, title, "dueDate", "userId", "updatedAt") values ($1, 'Internet', $2::date, $3, now())`, ["e2erem" + Date.now(), ymd(plusDays(1)), userId]);
const payDay = plusDays(3).getUTCDate();
await D.q(
  `insert into "Wallet" (id, name, kind, "paymentDay", "userId", "updatedAt") values ($1, 'Visa E2E', 'CREDIT_CARD', $2, $3, now())`,
  ["e2ewal" + Date.now(), payDay, userId]
);
const logs = async (kind) => (await D.q(`select kind, "refId", "dayKey" from "NotificationLog" where "userId" = $1 ${kind ? `and kind like $2` : ""} order by kind`, kind ? [userId, kind] : [userId]));
const sub = async () => (await D.q(`select "failCount" from "PushSubscription" where "userId" = $1`, [userId]))[0];

await s.check("Cron sin secreto o con secreto equivocado → 401", async () => {
  for (const a of [null, "Bearer nada", `Bearer ${env.CRON_SECRET}x`, env.CRON_SECRET]) {
    const r = await cron(a);
    expect(r.status === 401, `${a ? a.slice(0, 12) : "sin cabecera"} → ${r.status}`);
  }
  expect((await logs()).length === 0, "se envió algo sin autorización");
});

await s.check("Cron con secreto: avisa el recordatorio de mañana y la tarjeta en 3 días (9 a. m. local)", async () => {
  const r = await cron(`Bearer ${env.CRON_SECRET}`);
  expect(r.status === 200, `estado ${r.status}`);
  const body = await r.json();
  expect(body.inWindow >= 1 && body.processed >= 1, JSON.stringify(body));
  const l = await logs();
  const k = l.map((x) => x.kind).join(",");
  expect(k === "card-3,reminder-1", `avisos registrados: ${k} (zona ${TZ}, pago día ${payDay})`);
  expect(l.every((x) => x.dayKey === ymd(local)), `día ${l[0]?.dayKey} ≠ ${ymd(local)}`);
  expect((await sub()).failCount === 2, `failCount ${(await sub()).failCount} (el envío local falla a propósito)`);
});

await s.check("Correr el cron otra vez el mismo día no repite avisos", async () => {
  await cron(`Bearer ${env.CRON_SECRET}`);
  expect((await logs()).length === 2, `registros: ${(await logs()).length}`);
  expect((await sub()).failCount === 2, "volvió a intentar enviar");
});

await s.check("Fuera de las 9 a. m. locales no se envía", async () => {
  const other = offset >= 0 ? `Etc/GMT-${(offset + 3) % 12}` : "Etc/GMT+1";
  await D.q(`update "User" set "timeZone" = $2 where id = $1`, [userId, other]);
  await D.q(`delete from "NotificationLog" where "userId" = $1`, [userId]);
  const body = await (await cron(`Bearer ${env.CRON_SECRET}`)).json();
  expect((await logs()).length === 0, `envió en ${other}: ${JSON.stringify(body)}`);
  await D.q(`update "User" set "timeZone" = $2 where id = $1`, [userId, TZ]);
});

await s.check("Preferencia de pagos apagada: el cron no la incluye", async () => {
  await D.q(`update "User" set "pushPayments" = false where id = $1`, [userId]);
  await cron(`Bearer ${env.CRON_SECRET}`);
  expect((await logs()).length === 0, "envió con pagos apagados");
  await D.q(`update "User" set "pushPayments" = true where id = $1`, [userId]);
});

await s.check("Botón de prueba: sin sesión 401; con sesión intenta y luego limita a 1 cada 30 s", async () => {
  const anon = await newContext(browser, "escritorio");
  expect((await anon.request.post(BASE + "/api/push/test")).status() === 401, "sin sesión no dio 401");
  await anon.close();
  const r1 = await page.request.post(BASE + "/api/push/test");
  expect(r1.status() === 502, `primera prueba → ${r1.status()} (esperado 502: no hay teléfono real)`);
  const r2 = await page.request.post(BASE + "/api/push/test");
  expect(r2.status() === 429, `segunda prueba → ${r2.status()}`);
});

await s.check("Presupuesto: aviso al cruzar 80% y luego 100%, una vez por mes", async () => {
  await D.q(`delete from "NotificationLog" where "userId" = $1 and kind <> 'test'`, [userId]);
  // El primer gasto crea la categoría por defecto; después se le pone presupuesto de 100.
  await addTx(page, { type: "gasto", amount: "50" });
  const [cat] = await D.q(
    `select c.id, c.name from "Transaction" t join "Category" c on c.id = t."categoryId" where t."userId" = $1 limit 1`,
    [userId]
  );
  expect(cat, "no se guardó el primer gasto");
  await D.q(`insert into "Budget" (id, amount, "userId", "categoryId", "updatedAt") values ($1, 100, $2, $3, now())`, ["e2ebud" + Date.now(), userId, cat.id]);
  expect((await logs("budget%")).length === 0, "avisó sin presupuesto");
  await addTx(page, { type: "gasto", category: cat.name, amount: "35" });
  await page.waitForTimeout(2500);
  let b = (await logs("budget%")).map((x) => `${x.kind}:${x.refId === cat.id}`).join(",");
  expect(b === "budget-80:true", `al 85%: ${b}`);
  await addTx(page, { type: "gasto", category: cat.name, amount: "2" });
  await page.waitForTimeout(2000);
  expect((await logs("budget%")).length === 1, "repitió el aviso de 80%");
  // A punto de llegar a 5 fallos: el siguiente envío fallido borra la suscripción.
  await D.q(`update "PushSubscription" set "failCount" = 4 where "userId" = $1`, [userId]);
  await addTx(page, { type: "gasto", category: cat.name, amount: "20" });
  await page.waitForTimeout(2500);
  b = (await logs("budget%")).map((x) => x.kind).join(",");
  expect(b === "budget-100,budget-80", `al 107%: ${b}`);
  expect(!(await sub()), "la suscripción con 5 fallos seguidos no se borró");
});

await s.check("Los logs del servidor no muestran endpoints, claves ni secretos", async () => {
  const fd = fs.openSync(LOG, "r");
  const buf = Buffer.alloc(fs.statSync(LOG).size - logStart);
  fs.readSync(fd, buf, 0, buf.length, logStart);
  fs.closeSync(fd);
  const text = buf.toString("utf8");
  for (const [name, secret] of [["endpoint", ENDPOINT], ["ruta del endpoint", "e2e-push-"], ["p256dh", P256DH], ["clave privada", env.VAPID_PRIVATE_KEY], ["CRON_SECRET", env.CRON_SECRET]]) {
    expect(!text.includes(secret), `el log contiene ${name}`);
  }
  expect(/\[push\] envío fallido \(127\.0\.0\.1:9\): estado sin respuesta/.test(text), "no quedó el aviso de fallo (sin datos)");
});

await s.check("Borrar la cuenta borra sus avisos registrados y suscripciones", async () => {
  expect((await logs()).length > 0, "no había registros");
  await deleteAccountViaUI(page, A.email);
  const [n] = await D.q(`select (select count(*) from "NotificationLog" where "userId" = $1)::int + (select count(*) from "PushSubscription" where "userId" = $1)::int n`, [userId]);
  expect(n.n === 0, `quedaron ${n.n}`);
});

s.save();
await ctx.close();
await D.end();
await browser.close();
