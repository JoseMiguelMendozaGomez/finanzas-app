// Base común de las pruebas E2E de Inverza.
// Usa playwright-core ya presente en el disco (no instala nada) y el Chrome del sistema.
// Corre contra la app local (por defecto http://localhost:8790, `next start` de main).
// La base de datos local se consulta SOLO para verificar resultados (nunca producción).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const pwRequire = createRequire(
  process.env.PLAYWRIGHT_CORE_PKG ||
    "C:/jose_/navajas_project/node_modules/.pnpm/playwright-core@1.65.1/node_modules/playwright-core/package.json"
);
export const { chromium } = pwRequire("playwright-core");
const appRequire = createRequire(new URL("../package.json", import.meta.url));
const { Client } = appRequire("pg");

export const BASE = process.env.E2E_BASE || "http://localhost:8790";
export const CHROME = process.env.E2E_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
// Base LOCAL de prueba (prisma dev). El script se niega a usar otra cosa.
const LOCAL_DB = process.env.E2E_DB || "postgres://postgres:postgres@localhost:51214/template1?sslmode=disable";
if (!/localhost|127\.0\.0\.1/.test(LOCAL_DB)) throw new Error("E2E_DB no es local: me niego a seguir.");

export const PASSWORD = "E2e-Prueba-123";
export const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "out");
fs.mkdirSync(path.join(OUT, "capturas"), { recursive: true });

export const VIEWPORTS = {
  escritorio: { viewport: { width: 1280, height: 800 } },
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

export async function db() {
  const c = new Client({ connectionString: LOCAL_DB });
  await c.connect();
  return { q: async (sql, p = []) => (await c.query(sql, p)).rows, end: () => c.end() };
}

export const uniqueEmail = (tag = "") => `e2e+${tag}${Date.now()}${Math.floor(Math.random() * 1000)}@example.test`;

/** Resultado de un módulo: cada check queda como pasa/falla con detalle y captura. */
export class Suite {
  constructor(modulo) {
    this.modulo = modulo;
    this.results = [];
    this.issues = []; // consola / red / desbordes, por página
  }
  async check(nombre, fn, { page, vp = "escritorio", severidad = "Importante" } = {}) {
    const t0 = Date.now();
    try {
      const detalle = await fn();
      this.results.push({ modulo: this.modulo, nombre, vp, ok: true, detalle: detalle ?? "", ms: Date.now() - t0 });
      process.stdout.write(`  ✓ [${vp}] ${nombre}\n`);
    } catch (e) {
      let captura = null;
      if (page) {
        captura = path.join("capturas", `${this.modulo}-${slug(nombre)}-${vp}.png`);
        await page.screenshot({ path: path.join(OUT, captura), fullPage: false }).catch(() => (captura = null));
      }
      const msg = (e && e.message ? e.message : String(e)).split("\n")[0].slice(0, 400);
      this.results.push({ modulo: this.modulo, nombre, vp, ok: false, severidad, detalle: msg, captura, ms: Date.now() - t0 });
      process.stdout.write(`  ✗ [${vp}] ${nombre} — ${msg}\n`);
    }
  }
  /** Registra un hallazgo informativo sin contar como prueba. */
  note(nombre, detalle, { vp = "escritorio", severidad = "Menor", captura = null } = {}) {
    this.issues.push({ modulo: this.modulo, nombre, vp, severidad, detalle, captura });
  }
  save() {
    fs.writeFileSync(path.join(OUT, `${this.modulo}.json`), JSON.stringify({ results: this.results, issues: this.issues }, null, 2));
    const ok = this.results.filter((r) => r.ok).length;
    console.log(`\n${this.modulo}: ${ok} pasan, ${this.results.length - ok} fallan, ${this.issues.length} observaciones`);
  }
}

export const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").slice(0, 60).toLowerCase();
export function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** Vigila consola, errores de JS y respuestas 4xx/5xx de la página. */
export function watch(page, suite, vp, ignore = []) {
  const skip = (t) => [/cloudflareinsights/, /Failed to load resource: net::ERR_FAILED/, /favicon/, /Download the React DevTools/, ...ignore].some((r) => r.test(t));
  page.on("console", (m) => {
    if (m.type() === "error" && !skip(m.text())) suite.note("Error de consola", `${pathOf(page)} → ${m.text().slice(0, 240)}`, { vp });
  });
  page.on("pageerror", (e) => suite.note("Error de JavaScript", `${pathOf(page)} → ${e.message.slice(0, 240)}`, { vp, severidad: "Importante" }));
  page.on("requestfailed", (r) => {
    const err = r.failure()?.errorText || "";
    // ERR_ABORTED = navegación que cancela peticiones en curso (normal); la analítica no existe en local.
    if (/ERR_ABORTED/.test(err) || skip(r.url())) return;
    suite.note("Petición fallida", `${r.method()} ${r.url().replace(BASE, "")} → ${err} (en ${pathOf(page)})`, { vp });
  });
  page.on("response", (r) => {
    const s = r.status();
    if (s >= 400 && !skip(r.url())) suite.note(`Respuesta ${s}`, `${r.request().method()} ${r.url().replace(BASE, "")} (en ${pathOf(page)})`, { vp, severidad: s >= 500 ? "Importante" : "Menor" });
  });
}
const pathOf = (page) => {
  try {
    return page.url().replace(BASE, "") || "/";
  } catch {
    return "?";
  }
};

// El recorrido guiado de bienvenida taparía la pantalla en las demás suites: se marca como visto.
// Para probarlo, pasar { tour: true }.
export async function newContext(browser, vp, { tour = false, ...extra } = {}) {
  const ctx = await browser.newContext({ ...VIEWPORTS[vp], timezoneId: "America/Panama", locale: "es-PA", ...extra });
  if (!tour) await ctx.addInitScript(() => { try { localStorage.setItem("inverza-recorrido-v1", "1"); } catch {} });
  return ctx;
}

export async function launch() {
  return chromium.launch({ executablePath: CHROME });
}

/** Revisa desborde lateral, carga infinita y texto roto en la página actual. */
export async function healthCheck(page, suite, vp, label) {
  await page.waitForLoadState("domcontentloaded");
  // Carga infinita: el esqueleto de loading.tsx no debe seguir tras 10 s.
  const busy = await page
    .waitForFunction(() => !document.querySelector('[aria-busy="true"], .animate-pulse.skeleton, [data-loading="true"]'), null, { timeout: 10000 })
    .then(() => false)
    .catch(() => true);
  if (busy) suite.note("Carga que no termina", `${label}: sigue mostrando estado de carga a los 10 s`, { vp, severidad: "Importante" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) {
    const cap = path.join("capturas", `desborde-${slug(label)}-${vp}.png`);
    await page.screenshot({ path: path.join(OUT, cap) }).catch(() => {});
    suite.note("Desborde lateral", `${label}: ${overflow}px más ancho que la pantalla`, { vp, severidad: "Menor", captura: cap });
  }
  const text = await page.evaluate(() => document.body.innerText);
  const broken = text.match(/undefined|NaN|\[object Object\]|Invalid Date|\{\{|\bnull\b(?! \w)/g);
  if (broken) suite.note("Texto roto", `${label}: aparece «${[...new Set(broken)].join(", ")}»`, { vp, severidad: "Menor" });
  const english = text.match(/\b(Loading|Submit|Cancel|Delete|Error:|Something went wrong|Not Found)\b/g);
  if (english) suite.note("Texto sin traducir", `${label}: «${[...new Set(english)].join(", ")}»`, { vp, severidad: "Menor" });
}

// ── Cuentas de prueba ────────────────────────────────────────────────────────
export async function register(page, { name = "Prueba E2E", email = uniqueEmail(), password = PASSWORD } = {}) {
  await page.goto(BASE + "/registro", { waitUntil: "domcontentloaded" });
  await page.fill("#name", name);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.fill("#confirmPassword", password);
  await page.locator('input[name="acceptTerms"]').check();
  await Promise.all([page.waitForURL("**/dashboard**", { timeout: 30000 }), page.locator('form button[type="submit"]').click()]);
  return { email, password };
}

export async function login(page, email, password = PASSWORD, { remember = false } = {}) {
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  if (remember) await page.locator('input[name="rememberMe"]').check();
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL("**/dashboard**", { timeout: 30000 });
}

/** Borra la cuenta desde Perfil (así también se prueba esa función). */
export async function deleteAccountViaUI(page, email, password = PASSWORD) {
  await page.goto(BASE + "/perfil", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const pass = page.locator("#deleteAccountPassword");
  if (!(await pass.isVisible().catch(() => false))) {
    const open = page.getByRole("button", { name: /Eliminar mi cuenta|Eliminar cuenta/ }).first();
    if (await open.count()) await open.click();
  }
  await page.locator("#deleteAccountPassword").fill(password);
  const confirmEmail = page.locator('input[name="confirmEmail"]');
  if (await confirmEmail.count()) await confirmEmail.first().fill(email).catch(() => {});
  await page.getByRole("button", { name: "Sí, eliminar mi cuenta" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/perfil"), { timeout: 30000 });
}

/** Elige categoría (chip) en el formulario de gasto/ingreso del dashboard. */
export function txForm(page) {
  return page.locator("form", { has: page.locator('input[name="categoryId"]') });
}
export async function addTx(page, { type = "gasto", category, amount, date, description, notes, wallet } = {}) {
  await page.goto(`${BASE}/dashboard?vista=${type}`, { waitUntil: "domcontentloaded" });
  const form = txForm(page);
  await form.waitFor();
  const chips = form.locator('button[type="button"]');
  if (category) await chips.filter({ hasText: new RegExp(`^\\s*${category}\\s*$`) }).first().click();
  else await chips.first().click();
  if (wallet) await form.locator("button", { hasText: wallet }).first().click();
  await form.locator("#amount").fill(String(amount));
  if (date) await form.locator("#date").fill(date);
  if (description) await form.locator("#description").fill(description);
  if (notes) {
    const add = form.getByRole("button", { name: /Agregar nota/ });
    if (await add.count()) await add.click();
    await form.locator("#notes").fill(notes);
  }
  await form.locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);
}
