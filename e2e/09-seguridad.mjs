// Seguridad: página pública /seguridad, "Descargar mis datos" y aviso por correo al entrar desde un navegador nuevo.
// Los correos se comprueban en el log del servidor local (sin RESEND_API_KEY se imprimen ahí).
import fs from "node:fs";
import path from "node:path";
import { BASE, OUT, Suite, db, expect, healthCheck, launch, login, newContext, register, deleteAccountViaUI, addTx, watch } from "./lib.mjs";

const LOG = process.env.E2E_SERVER_LOG;
if (!LOG) throw new Error("Falta E2E_SERVER_LOG (ruta del log de next start)");
const logSize = () => fs.statSync(LOG).size;
const logSince = (from) => {
  const fd = fs.openSync(LOG, "r");
  const len = logSize() - from;
  const buf = Buffer.alloc(Math.max(0, len));
  fs.readSync(fd, buf, 0, buf.length, from);
  fs.closeSync(fd);
  return buf.toString("utf8");
};
const count = (text, re) => (text.match(re) || []).length;
const NUEVO = /Asunto: Nuevo inicio de sesión/g;

const s = new Suite("seguridad");
const browser = await launch();
const D = await db();

// 1. Página pública /seguridad, sin sesión, en ambos tamaños.
for (const vp of ["escritorio", "movil"]) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, s, vp);
  await s.check("La página /seguridad abre sin sesión", async () => {
    const r = await page.goto(BASE + "/seguridad", { waitUntil: "load" });
    expect(r.status() === 200, `estado ${r.status()}`);
    await page.getByRole("heading", { name: "Tu dinero y tus datos están seguros" }).waitFor();
    for (const t of ["Lo que nunca te pedimos", "Copias de seguridad", "Tú tienes el control"]) {
      expect(await page.getByRole("heading", { name: new RegExp(t) }).count(), `falta la sección ${t}`);
    }
    await healthCheck(page, s, vp, "/seguridad");
    await page.screenshot({ path: path.join(OUT, "capturas", `seguridad-${vp}.png`), fullPage: true });
  }, { page, vp });
  await s.check("El pie de la portada enlaza a Seguridad", async () => {
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.locator("footer").getByRole("link", { name: "Seguridad" }).click();
    await page.waitForURL("**/seguridad");
  }, { page, vp });
  await ctx.close();
}

// 2. Registro: pone la marca del navegador y NO avisa (cuenta recién creada).
const ctxA = await newContext(browser, "escritorio", { acceptDownloads: true });
const pageA = await ctxA.newPage();
watch(pageA, s, "escritorio");
let account;
let from = logSize();
await s.check("Registrarse pone la marca del navegador sin enviar aviso", async () => {
  account = await register(pageA);
  await pageA.waitForTimeout(800);
  const cookie = (await ctxA.cookies()).find((c) => c.name === "inverza-dispositivo");
  expect(cookie, "no hay cookie inverza-dispositivo");
  expect(cookie.httpOnly, "la cookie no es httpOnly");
  expect(cookie.expires > Date.now() / 1000 + 300 * 86400, "la cookie dura menos de 300 días");
  expect(count(logSince(from), NUEVO) === 0, "se envió aviso al registrarse");
}, { page: pageA });

// La cuenta "existe desde hace un día" para que los avisos apliquen.
await D.q(`update "User" set "createdAt" = now() - interval '1 day' where email = $1`, [account.email]);

await s.check("Volver a entrar desde el mismo navegador no avisa", async () => {
  from = logSize();
  await pageA.context().clearCookies({ name: "authjs.session-token" });
  await login(pageA, account.email);
  await pageA.waitForTimeout(800);
  expect(count(logSince(from), NUEVO) === 0, "se envió aviso desde un navegador conocido");
}, { page: pageA });

// 3. Otro navegador (contexto nuevo, en móvil): avisa una vez, con navegador y sin datos de más.
const ctxB = await newContext(browser, "movil", {
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
});
const pageB = await ctxB.newPage();
watch(pageB, s, "movil");
await s.check("Entrar desde un navegador nuevo envía un aviso por correo", async () => {
  from = logSize();
  await login(pageB, account.email);
  await pageB.waitForTimeout(1200);
  const text = logSince(from);
  expect(count(text, NUEVO) === 1, `avisos enviados: ${count(text, NUEVO)}`);
  expect(text.includes("Chrome en Android"), "el aviso no dice el navegador");
  expect(text.includes("/perfil"), "el aviso no enlaza a Perfil");
  expect(text.includes("tu hora"), "el aviso no usa la hora de la persona");
}, { page: pageB, vp: "movil" });
await s.check("Ese navegador queda conocido: la siguiente entrada no avisa", async () => {
  await pageB.context().clearCookies({ name: "authjs.session-token" });
  from = logSize();
  await login(pageB, account.email);
  await pageB.waitForTimeout(800);
  expect(count(logSince(from), NUEVO) === 0, "volvió a avisar");
}, { page: pageB, vp: "movil" });
await ctxB.close();

// 4. Descargar mis datos.
await addTx(pageA, { type: "gasto", amount: "12.34", description: "Prueba exportar" });
for (const vp of ["escritorio", "movil"]) {
  const ctx = vp === "escritorio" ? ctxA : await newContext(browser, vp, { acceptDownloads: true });
  const page = vp === "escritorio" ? pageA : await ctx.newPage();
  if (vp === "movil") await login(page, account.email);
  await s.check("Perfil → Descargar mis datos baja un JSON completo y avisa por correo", async () => {
    await page.goto(BASE + "/perfil", { waitUntil: "load" });
    const btn = page.getByRole("button", { name: "Descargar mis datos" });
    await btn.scrollIntoViewIfNeeded();
    from = logSize();
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), btn.click()]);
    expect(/^inverza-mis-datos-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), `nombre ${dl.suggestedFilename()}`);
    const file = path.join(OUT, `export-${vp}.json`);
    await dl.saveAs(file);
    const raw = fs.readFileSync(file, "utf8");
    const data = JSON.parse(raw);
    fs.rmSync(file);
    expect(data.cuenta.correo === account.email, "el correo no coincide");
    expect(data.movimientos.some((m) => m.monto === 12.34 && m.descripcion === "Prueba exportar" && m.tipo === "gasto"), "falta el movimiento");
    expect(data.categorias.length > 0, "sin categorías");
    for (const k of ["cuentasYTarjetas", "transferencias", "metas", "recordatorios", "reglasDeCategoria"]) expect(Array.isArray(data[k]), `falta ${k}`);
    expect(!/hashedPassword|\$2[aby]\$|sessionVersion|sessionToken/.test(raw), "el archivo trae datos de contraseña o sesión");
    await page.getByText("Listo. Te enviamos un correo").waitFor({ timeout: 5000 });
    expect(count(logSince(from), /Asunto: Descargaste una copia de tus datos/g) === 1, "no se envió el aviso de descarga");
    await page.screenshot({ path: path.join(OUT, "capturas", `perfil-exportar-${vp}.png`) });
  }, { page, vp });
  if (vp === "movil") await ctx.close();
}

// 5. Sin sesión, la acción no entrega nada (otro navegador sin entrar).
await s.check("Perfil sin sesión manda a entrar", async () => {
  const ctx = await newContext(browser, "escritorio");
  const p = await ctx.newPage();
  await p.goto(BASE + "/perfil", { waitUntil: "load" });
  expect(new URL(p.url()).pathname === "/login", `quedó en ${p.url()}`);
  await ctx.close();
});

await deleteAccountViaUI(pageA, account.email);
await ctxA.close();
s.save();
await D.end();
await browser.close();
