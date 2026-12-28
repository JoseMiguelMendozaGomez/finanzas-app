// Notificaciones push, parte 1: estados del interruptor en Perfil, suscribir/desuscribir,
// cerrar sesión suelta el dispositivo, y la API no deja tocar suscripciones de otra cuenta.
// Notification y PushManager se simulan (Chrome sin interfaz no habla con el servicio de push real).
import path from "node:path";
import { BASE, OUT, Suite, db, expect, healthCheck, launch, newContext, register, deleteAccountViaUI, watch } from "./lib.mjs";

const s = new Suite("push");
const browser = await launch();
const D = await db();

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

/** Simulación en el navegador. opts: { permission, noPush, standalone } */
function mock(opts) {
  const permKey = "e2e-perm";
  if (!sessionStorage.getItem(permKey)) sessionStorage.setItem(permKey, opts.permission || "default");
  if (opts.noPush) {
    delete window.PushManager;
    return;
  }
  if (opts.standalone) {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q.includes("display-mode: standalone") ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
  }
  class FakeNotification {
    static get permission() {
      return sessionStorage.getItem(permKey);
    }
    static async requestPermission() {
      if (sessionStorage.getItem(permKey) === "default") sessionStorage.setItem(permKey, opts.answer || "granted");
      return sessionStorage.getItem(permKey);
    }
  }
  Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true });
  window.PushManager = window.PushManager || function () {};
  const makeSub = (data) => ({
    endpoint: data.endpoint,
    options: { applicationServerKey: null },
    toJSON: () => ({ endpoint: data.endpoint, expirationTime: null, keys: data.keys }),
    unsubscribe: async () => {
      localStorage.removeItem("e2e-sub");
      return true;
    },
  });
  const pm = {
    async getSubscription() {
      const raw = localStorage.getItem("e2e-sub");
      return raw ? makeSub(JSON.parse(raw)) : null;
    },
    async subscribe(o) {
      if (!(o.applicationServerKey instanceof Uint8Array) || o.applicationServerKey.length !== 65) throw new Error("clave mal convertida");
      const rnd = Math.random().toString(36).slice(2);
      const data = {
        endpoint: "https://fcm.googleapis.com/fcm/send/e2e-" + rnd,
        keys: { p256dh: "B" + "A".repeat(86), auth: "C".repeat(22) },
      };
      localStorage.setItem("e2e-sub", JSON.stringify(data));
      return makeSub(data);
    },
  };
  Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => pm, configurable: true });
}

const status = (page) => page.locator("[data-push-status]").getAttribute("data-push-status");
async function waitStatus(page, expected) {
  await page.waitForFunction((e) => document.querySelector("[data-push-status]")?.getAttribute("data-push-status") === e, expected, { timeout: 10000 });
}
async function openProfile(page) {
  await page.goto(BASE + "/perfil", { waitUntil: "load" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.locator("[data-push-status]").scrollIntoViewIfNeeded();
}
const subsOf = async (email) =>
  (await D.q(`select s.endpoint, s."failCount" from "PushSubscription" s join "User" u on u.id = s."userId" where u.email = $1`, [email]));

// ── Estados (móvil 390×844) ──
const STATES = [
  { name: "sin soporte", opts: { noPush: true }, expect: "unsupported", text: "Este navegador no permite avisos" },
  { name: "iPhone sin instalar", opts: { permission: "default" }, ua: IPHONE_UA, expect: "ios-install", text: "instala Inverza en tu pantalla de inicio" },
  { name: "iPhone instalada", opts: { permission: "default", standalone: true }, ua: IPHONE_UA, expect: "off", text: "Activar avisos" },
  { name: "bloqueado", opts: { permission: "denied" }, expect: "denied", text: "Los avisos están bloqueados" },
  { name: "pendiente", opts: { permission: "default" }, expect: "off", text: "Activar avisos" },
];
const ctx0 = await newContext(browser, "movil");
const p0 = await ctx0.newPage();
const acc0 = await register(p0);
const cookies0 = await ctx0.cookies();
await ctx0.close();
for (const st of STATES) {
  const ctx = await newContext(browser, "movil", st.ua ? { userAgent: st.ua } : {});
  await ctx.addCookies(cookies0);
  await ctx.addInitScript(mock, st.opts);
  const page = await ctx.newPage();
  watch(page, s, "movil");
  await s.check(`Estado «${st.name}»`, async () => {
    await openProfile(page);
    await waitStatus(page, st.expect);
    await page.locator("[data-push-status]").getByText(st.text).first().waitFor();
    if (st.expect === "ios-install") expect(await page.locator('[data-push-status] a[href="/instalar"]').count(), "falta el enlace a /instalar");
    await healthCheck(page, s, "movil", `perfil push ${st.name}`);
    // Ningún campo de Perfil con letra < 16 px.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("input:not([type=checkbox]):not([type=hidden]), select, textarea")]
        .filter((el) => el.offsetParent && parseFloat(getComputedStyle(el).fontSize) < 16)
        .map((el) => (el.closest("[data-push-status]") ? "push:" : "") + (el.id || el.name) + " " + getComputedStyle(el).fontSize)
    );
    expect(small.length === 0, `campos con letra < 16 px (iPhone hace zoom): ${small.join(", ")}`);
    await page.locator("[data-push-status]").screenshot({ path: path.join(OUT, "capturas", `push-${st.expect}-${st.name.replace(/\s/g, "-")}.png`) });
  }, { page, vp: "movil" });
  await ctx.close();
}
await (async () => {
  const ctx = await newContext(browser, "escritorio");
  await ctx.addCookies(cookies0);
  const page = await ctx.newPage();
  await deleteAccountViaUI(page, acc0.email);
  await ctx.close();
})();

// ── Activar, preferencias, apagar, cerrar sesión ──
const ctxA = await newContext(browser, "escritorio");
await ctxA.addInitScript(mock, { permission: "default" });
const pageA = await ctxA.newPage();
watch(pageA, s, "escritorio");
const A = await register(pageA);

await s.check("«Activar avisos» pide permiso, suscribe y guarda en el servidor", async () => {
  await openProfile(pageA);
  await waitStatus(pageA, "off");
  await pageA.getByRole("button", { name: "Activar avisos" }).click();
  await waitStatus(pageA, "on");
  const subs = await subsOf(A.email);
  expect(subs.length === 1, `suscripciones: ${subs.length}`);
  const [u] = await D.q(`select "timeZone" from "User" where email = $1`, [A.email]);
  expect(u.timeZone === "America/Panama", `zona guardada: ${u.timeZone}`);
  const c = (await ctxA.cookies()).find((k) => k.name === "inverza-push");
  expect(c && c.httpOnly, "falta la cookie httpOnly del dispositivo");
  await pageA.locator("[data-push-status]").screenshot({ path: path.join(OUT, "capturas", "push-on-escritorio.png") });
}, { page: pageA });

await s.check("Preferencias de pagos y presupuestos se guardan", async () => {
  await pageA.getByRole("switch", { name: /Pagos/ }).click({ force: true });
  await pageA.waitForTimeout(1200);
  let [u] = await D.q(`select "pushPayments", "pushBudgets" from "User" where email = $1`, [A.email]);
  expect(u.pushPayments === false && u.pushBudgets === true, JSON.stringify(u));
  await openProfile(pageA);
  await waitStatus(pageA, "on");
  expect(!(await pageA.getByRole("switch", { name: /Pagos/ }).isChecked()), "Pagos volvió a encenderse al recargar");
  await pageA.getByRole("switch", { name: /Pagos/ }).click({ force: true });
  await pageA.waitForTimeout(1200);
  [u] = await D.q(`select "pushPayments" from "User" where email = $1`, [A.email]);
  expect(u.pushPayments === true, "no volvió a true");
}, { page: pageA });

await s.check("Apagar los avisos borra la suscripción aquí y en el servidor", async () => {
  await pageA.getByRole("switch", { name: "Avisos en este dispositivo" }).click({ force: true });
  await waitStatus(pageA, "off");
  expect((await subsOf(A.email)).length === 0, "quedó en el servidor");
  expect(!(await pageA.evaluate(() => localStorage.getItem("e2e-sub"))), "quedó en el navegador");
}, { page: pageA });

await s.check("Cerrar sesión suelta este dispositivo (navegador y servidor)", async () => {
  await openProfile(pageA);
  await waitStatus(pageA, "off");
  await pageA.getByRole("button", { name: "Activar avisos" }).click();
  await waitStatus(pageA, "on");
  expect((await subsOf(A.email)).length === 1, "no se suscribió");
  await pageA.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
  await pageA.waitForURL((u) => !u.pathname.startsWith("/perfil"), { timeout: 20000 });
  await pageA.waitForTimeout(800);
  expect((await subsOf(A.email)).length === 0, "la suscripción siguió en el servidor");
  expect(!(await pageA.evaluate(() => localStorage.getItem("e2e-sub"))), "la suscripción siguió en el navegador");
  expect(!(await pageA.evaluate(() => localStorage.getItem("inverza-push-usuario"))), "quedó el dueño guardado");
}, { page: pageA });

// ── API ──
await s.check("Sin sesión, la API de push responde 401", async () => {
  const ctx = await newContext(browser, "escritorio");
  const body = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "B" + "A".repeat(86), auth: "C".repeat(22) } };
  for (const p of ["/api/push/subscribe", "/api/push/unsubscribe"]) {
    const r = await ctx.request.post(BASE + p, { data: body });
    expect(r.status() === 401, `${p} → ${r.status()}`);
  }
  await ctx.close();
});

const ctxB = await newContext(browser, "escritorio");
const pageB = await ctxB.newPage();
const B = await register(pageB);
await pageA.goto(BASE + "/login");
await (await import("./lib.mjs")).login(pageA, A.email);
const subA = { endpoint: "https://fcm.googleapis.com/fcm/send/e2e-a-" + Date.now(), keys: { p256dh: "B" + "A".repeat(86), auth: "C".repeat(22) } };

await s.check("Datos inválidos se rechazan (400)", async () => {
  const bad = [
    { endpoint: "http://inseguro.test/x", keys: subA.keys },
    { endpoint: "no es url", keys: subA.keys },
    { endpoint: subA.endpoint, keys: { p256dh: "<b>", auth: "C".repeat(22) } },
    { endpoint: "https://x.test/" + "a".repeat(1100), keys: subA.keys },
    { endpoint: "https://evil.test/push", keys: subA.keys },
    { endpoint: "https://fcm.googleapis.com.evil.test/push", keys: subA.keys },
  ];
  for (const d of bad) {
    const r = await pageA.request.post(BASE + "/api/push/subscribe", { data: d });
    expect(r.status() === 400, `${JSON.stringify(d).slice(0, 60)} → ${r.status()}`);
  }
});

await s.check("Pedidos desde otra página (otro origen) se rechazan con 403", async () => {
  for (const p of ["/api/push/subscribe", "/api/push/unsubscribe", "/api/push/test"]) {
    const r = await pageA.request.post(BASE + p, { data: subA, headers: { origin: "https://evil.test" } });
    expect(r.status() === 403, `${p} → ${r.status()}`);
  }
});

await s.check("Máximo 10 dispositivos por cuenta: el más viejo se borra", async () => {
  for (let i = 0; i < 11; i++) {
    const r = await pageA.request.post(BASE + "/api/push/subscribe", { data: { endpoint: `${subA.endpoint}-tope-${i}`, keys: subA.keys } });
    expect(r.ok(), `suscripción ${i} → ${r.status()}`);
  }
  const subs = await subsOf(A.email);
  expect(subs.length === 10, `quedaron ${subs.length}`);
  expect(!subs.some((x) => x.endpoint.endsWith("-tope-0")), "no se borró la más vieja");
  await D.q(`delete from "PushSubscription" where endpoint like $1`, [`${subA.endpoint}-tope-%`]);
});

await s.check("Otra cuenta no puede borrar mi suscripción", async () => {
  expect((await pageA.request.post(BASE + "/api/push/subscribe", { data: subA })).ok(), "A no pudo suscribirse");
  const r = await pageB.request.post(BASE + "/api/push/unsubscribe", { data: { endpoint: subA.endpoint } });
  expect(r.ok(), `B → ${r.status()}`);
  expect((await subsOf(A.email)).length === 1, "B borró la suscripción de A");
});

await s.check("El dueño sale de la sesión: un userId enviado se ignora", async () => {
  const [b] = await D.q(`select id from "User" where email = $1`, [B.email]);
  const other = { endpoint: subA.endpoint + "-2", keys: subA.keys, userId: b.id };
  expect((await pageA.request.post(BASE + "/api/push/subscribe", { data: other })).ok(), "falló");
  const [row] = await D.q(`select u.email from "PushSubscription" s join "User" u on u.id = s."userId" where s.endpoint = $1`, [other.endpoint]);
  expect(row.email === A.email, "se guardó para la cuenta enviada por el cliente");
});

await s.check("Mismo dispositivo con otra cuenta: la suscripción pasa a la cuenta actual", async () => {
  expect((await pageB.request.post(BASE + "/api/push/subscribe", { data: subA })).ok(), "falló");
  const [row] = await D.q(`select u.email from "PushSubscription" s join "User" u on u.id = s."userId" where s.endpoint = $1`, [subA.endpoint]);
  expect(row.email === B.email, `quedó en ${row.email}`);
});

await s.check("Borrar la cuenta borra sus suscripciones", async () => {
  expect((await subsOf(B.email)).length >= 1, "B no tenía suscripción");
  const [b] = await D.q(`select id from "User" where email = $1`, [B.email]);
  await deleteAccountViaUI(pageB, B.email);
  const [n] = await D.q(`select count(*)::int n from "PushSubscription" where "userId" = $1`, [b.id]);
  expect(n.n === 0, `quedaron ${n.n}`);
});

await deleteAccountViaUI(pageA, A.email);
s.save();
await ctxA.close();
await ctxB.close();
await D.end();
await browser.close();
