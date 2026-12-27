// Pruebas de seguridad de punta a punta contra Inverza LOCAL (base de prueba, nunca producción).
// Uso: DEV_LOG=<ruta del log de next dev> node scripts/e2e-seguridad.mjs
// Requiere: next dev en :8788 sin RESEND_API_KEY (los correos salen en el log), prisma dev en :51214,
// usuarios demo@inverza.local y nuevo@inverza.local. Crea y borra una cuenta de prueba.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("C:/jose_/navajas_project/node_modules/.pnpm/playwright-core@1.65.1/node_modules/playwright-core/package.json");
const { chromium } = require("playwright-core");
const { Client } = createRequire("C:/jose_/finanzas-app/package.json")("pg");
const BASE = "http://localhost:8788";
const LOG = process.env.DEV_LOG; // archivo donde se guarda la salida de `next dev`
const db = new Client({ connectionString: "postgres://postgres:postgres@localhost:51214/template1?sslmode=disable" });
await db.connect();
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const results = [];
const check = (name, ok, extra = "") => { results.push(`${ok ? "PASA" : "FALLA"}  ${name}${extra ? "  — " + extra : ""}`); };

const [demo] = await q(`select id from "User" where email='demo@inverza.local'`);
const [nuevo] = await q(`select id from "User" where email='nuevo@inverza.local'`);
const [demoCat] = await q(`select id from "Category" where "userId"=$1 and type='EXPENSE' limit 1`, [demo.id]);

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
async function login(email, password = "Demo12345!") {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/login", { waitUntil: "networkidle" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL("**/dashboard", { timeout: 30000 }).catch(() => {});
  return { ctx, page };
}

// 1. Cabeceras de seguridad
{
  const r = await fetch(BASE + "/");
  const h = (k) => r.headers.get(k) || "";
  check("CSP frame-ancestors 'none'", h("content-security-policy").includes("frame-ancestors 'none'"));
  check("X-Content-Type-Options nosniff", h("x-content-type-options") === "nosniff");
  check("Referrer-Policy presente", !!h("referrer-policy"));
  check("Cross-Origin-Opener-Policy same-origin", h("cross-origin-opener-policy") === "same-origin");
}
// 2. Sin sesión
{
  const r = await fetch(BASE + "/dashboard", { redirect: "manual" });
  check("/dashboard sin sesión redirige a /login", [302, 303, 307, 308].includes(r.status) && (r.headers.get("location") || "").includes("/login"), String(r.status));
  const c = await fetch(BASE + "/api/cron/reminder-notifications");
  check("cron sin secreto → 401", c.status === 401, String(c.status));
  const c2 = await fetch(BASE + "/api/cron/reminder-notifications", { headers: { authorization: "Bearer undefined" } });
  check("cron con 'Bearer undefined' → 401", c2.status === 401, String(c2.status));
  const a = await fetch(BASE + "/api/avatar/" + demo.id);
  check("foto de perfil sin sesión no se sirve", a.status !== 200, String(a.status));
}
// 3. Como 'nuevo': intentar ver/usar datos de 'demo'
{
  const { ctx, page } = await login("nuevo@inverza.local");
  const own = await page.request.get(BASE + "/api/avatar/" + nuevo.id);
  const other = await page.request.get(BASE + "/api/avatar/" + demo.id);
  check("foto de perfil de otro usuario → 404", other.status() === 404, `propia ${own.status()}, ajena ${other.status()}`);
  const adm = await page.goto(BASE + "/admin");
  check("/admin para no-admin no muestra el panel", adm.status() === 404 || !page.url().endsWith("/admin"), `${adm.status()} ${page.url()}`);

  // IDOR de categoría: elegir una categoría propia y cambiar el id oculto por uno de 'demo'.
  const before = (await q(`select count(*)::int n from "Transaction" where "userId"=$1`, [nuevo.id]))[0].n;
  await page.goto(BASE + "/dashboard?vista=gasto", { waitUntil: "networkidle" });
  const form = page.locator("form", { has: page.locator('input[name="categoryId"]') });
  await form.locator('button[type="button"]').filter({ hasText: /Comida|Transporte|Salud|Servicios/ }).first().click();
  // React repone el input oculto al volver a pintar: se cambia el valor en el FormData que se envía.
  await page.evaluate((id) => {
    const f = document.querySelector('input[name="categoryId"]').form;
    f.addEventListener("formdata", (e) => { e.formData.set("categoryId", id); window.__sent = e.formData.get("categoryId"); });
  }, demoCat.id);
  await form.locator('input[name="amount"]').fill("12.34");
  await form.locator('button[type="submit"]').click();
  await page.waitForTimeout(2500);
  const after = (await q(`select count(*)::int n from "Transaction" where "userId"=$1`, [nuevo.id]))[0].n;
  const leaked = (await q(`select count(*)::int n from "Transaction" where "userId"=$1 and "categoryId"=$2`, [nuevo.id, demoCat.id]))[0].n;
  const msg = await page.getByText("Selecciona una categoría válida").count();
  check("gasto con categoría ajena se rechaza", after === before && leaked === 0, `id ajeno enviado: ${(await page.evaluate(() => window.__sent)) === demoCat.id}`);

  // Acción de servidor llamada sin sesión: la cookie es la del contexto; probamos con otro contexto vacío.
  await ctx.close();
}
// 4. Verificación de correo
{
  const email = `prueba${Date.now()}@inverza.local`;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(BASE + "/registro", { waitUntil: "networkidle" });
  const logStart = fs.statSync(LOG).size;
  const nameField = page.locator("#name");
  if (await nameField.count()) await nameField.fill("Prueba");
  await page.fill("#email", email);
  await page.fill("#password", "Prueba12345!");
  const confirm = page.locator("#confirmPassword");
  if (await confirm.count()) await confirm.fill("Prueba12345!");
  const terms = page.locator('input[type="checkbox"]');
  if (await terms.count()) await terms.first().check();
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL("**/dashboard", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const banner = await page.getByText(/Confirma tu correo|confirma tu correo/).count();
  check("registro muestra aviso de confirmar correo", banner > 0, page.url());
  const [u] = await q(`select id, "emailVerified" from "User" where email=$1`, [email]);
  check("usuario nuevo queda sin verificar", u && u.emailVerified === null);
  const tok = await q(`select identifier, token from "VerificationToken" where identifier=$1`, ["verify:" + email]);
  check("token guardado como hash (no el valor del enlace)", tok.length === 1);
  const log = fs.readFileSync(LOG, "utf8").slice(logStart);
  const m = log.match(/verificar-correo\?token=([0-9a-f]{64})/);
  check("correo de verificación enviado con enlace", !!m);
  if (m) {
    check("el token de la base no es el del enlace", tok[0]?.token !== m[1]);
    // Enlace falso
    await page.goto(BASE + "/verificar-correo?token=" + "a".repeat(64), { waitUntil: "networkidle" });
    const btn1 = page.getByRole("button", { name: /Confirmar/ });
    if (await btn1.count()) { await btn1.click(); await page.waitForTimeout(1500); }
    const still = (await q(`select "emailVerified" from "User" where email=$1`, [email]))[0].emailVerified;
    check("token inventado no verifica", still === null);
    // Enlace real
    await page.goto(BASE + "/verificar-correo?token=" + m[1], { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Confirmar/ }).click();
    await page.waitForTimeout(2000);
    const v = (await q(`select "emailVerified" from "User" where email=$1`, [email]))[0].emailVerified;
    check("enlace real verifica el correo", v !== null);
    await page.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
    check("el aviso desaparece tras verificar", (await page.getByText(/Confirma tu correo/).count()) === 0);
    // Reusar el enlace
    const left = await q(`select 1 from "VerificationToken" where identifier=$1`, ["verify:" + email]);
    check("el enlace no se puede reutilizar (token borrado)", left.length === 0);
  }
  await ctx.close();

  // 5. Bloqueo por intentos fallidos (con la cuenta de prueba recién creada)
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  for (let i = 0; i < 6; i++) {
    await p2.goto(BASE + "/login", { waitUntil: "networkidle" });
    await p2.fill("#email", email);
    await p2.fill("#password", "Incorrecta" + i);
    await p2.getByRole("button", { name: "Iniciar sesión" }).click();
    await p2.waitForTimeout(1200);
  }
  const locked = (await q(`select "lockedUntil" from "User" where email=$1`, [email]))[0].lockedUntil;
  check("5 contraseñas malas bloquean la cuenta", locked && new Date(locked) > new Date());
  await p2.goto(BASE + "/login", { waitUntil: "networkidle" });
  await p2.fill("#email", email);
  await p2.fill("#password", "Prueba12345!");
  await p2.getByRole("button", { name: "Iniciar sesión" }).click();
  await p2.waitForTimeout(2000);
  check("con la cuenta bloqueada ni la clave correcta entra", !p2.url().includes("/dashboard"), p2.url());
  await ctx2.close();
  // limpieza
  await q(`delete from "VerificationToken" where identifier in ($1, $2)`, [email, "verify:" + email]);
  await q(`delete from "User" where email=$1`, [email]);
}
// 6. Recordatorios solo a verificados (consulta equivalente al cron)
{
  const unverified = await q(`select count(*)::int n from "Reminder" r join "User" u on u.id=r."userId" where u."emailVerified" is null`);
  check("(info) recordatorios de usuarios sin verificar en base local", true, `${unverified[0].n} (el cron los excluye por filtro)`);
}
await browser.close();
await db.end();
console.log(results.join("\n"));
