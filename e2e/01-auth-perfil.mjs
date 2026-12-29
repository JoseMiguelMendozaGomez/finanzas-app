// 1. Auth y 2. Perfil (+ privacidad). Cuentas nuevas e2e+...@example.test, borradas al final desde la app.
import fs from "node:fs";
import path from "node:path";
import { BASE, PASSWORD, OUT, Suite, db, expect, launch, newContext, watch, healthCheck, register, login, deleteAccountViaUI, uniqueEmail, addTx } from "./lib.mjs";

const auth = new Suite("auth");
const perfil = new Suite("perfil");
const browser = await launch();
const D = await db();

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Auth (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, auth, vp);
  const email = uniqueEmail("auth");

  await auth.check("Registro: camino feliz lleva al dashboard", async () => {
    await register(page, { email });
    await healthCheck(page, auth, vp, "dashboard recién registrado");
    const u = await D.q(`select "emailVerified" from "User" where email=$1`, [email]);
    expect(u.length === 1, "no se creó el usuario");
  }, { page, vp });

  // Cerrar sesión para probar el resto del registro
  await ctx.clearCookies();

  await auth.check("Registro: correo repetido muestra error", async () => {
    await page.goto(BASE + "/registro");
    await page.fill("#name", "Otro");
    await page.fill("#email", email);
    await page.fill("#password", PASSWORD);
    await page.fill("#confirmPassword", PASSWORD);
    await page.locator('input[name="acceptTerms"]').check();
    await page.locator('form button[type="submit"]').click();
    await page.getByText(/Ya existe una cuenta/).waitFor({ timeout: 8000 });
    return "Revela que el correo existe (enumeración de cuentas)";
  }, { page, vp });

  await auth.check("Registro: contraseña débil rechazada", async () => {
    await page.goto(BASE + "/registro");
    await page.fill("#name", "Débil");
    await page.fill("#email", uniqueEmail("debil"));
    await page.fill("#password", "abc");
    await page.fill("#confirmPassword", "abc");
    await page.locator('input[name="acceptTerms"]').check();
    await page.locator('form button[type="submit"]').click();
    await page.getByText(/Mínimo 8 caracteres|al menos un número/).first().waitFor({ timeout: 8000 });
  }, { page, vp });

  await auth.check("Registro: campos vacíos (sin validación del navegador) dan errores del servidor", async () => {
    await page.goto(BASE + "/registro");
    await page.evaluate(() => document.querySelectorAll("[required]").forEach((e) => e.removeAttribute("required")));
    await page.evaluate(() => document.querySelectorAll('input[type="email"]').forEach((e) => e.setAttribute("type", "text")));
    await page.locator('form button[type="submit"]').click();
    await page.getByText(/requerido|muy corto|Mínimo/).first().waitFor({ timeout: 8000 });
    expect(page.url().includes("/registro"), "salió de /registro con campos vacíos");
  }, { page, vp });

  await auth.check("Login: contraseña incorrecta", async () => {
    await page.goto(BASE + "/login");
    await page.fill("#email", email);
    await page.fill("#password", "Mala-clave-1");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByText("Correo o contraseña incorrectos").waitFor({ timeout: 8000 });
  }, { page, vp });

  await auth.check("Login: usuario inexistente da el mismo mensaje genérico", async () => {
    await page.goto(BASE + "/login");
    await page.fill("#email", uniqueEmail("noexiste"));
    await page.fill("#password", "Lo-que-sea-1");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByText("Correo o contraseña incorrectos").waitFor({ timeout: 8000 });
  }, { page, vp });
  // la cuenta acumuló 1 intento fallido; se limpia al entrar bien

  await auth.check("Recordarme: la sesión sigue en un contexto nuevo", async () => {
    await login(page, email, PASSWORD, { remember: true });
    const state = await ctx.storageState();
    const cookie = state.cookies.find((c) => /authjs\.session-token|next-auth\.session-token/.test(c.name));
    expect(cookie, "no hay cookie de sesión");
    const days = cookie.expires > 0 ? Math.round((cookie.expires * 1000 - Date.now()) / 86400000) : "sesión";
    // Cerrar el navegador borra las cookies de sesión; solo sobreviven las que tienen vencimiento.
    const afterClose = { ...state, cookies: state.cookies.filter((c) => c.expires > 0) };
    const ctx2 = await newContext(browser, vp, { storageState: afterClose });
    const p2 = await ctx2.newPage();
    await p2.goto(BASE + "/dashboard");
    const ok = p2.url().includes("/dashboard");
    await ctx2.close();
    expect(ok, "tras cerrar y abrir el navegador pidió login");
    return `cookie vence en ${days} días`;
  }, { page, vp });

  await auth.check("Sin Recordarme: al cerrar el navegador se cierra la sesión", async () => {
    await ctx.clearCookies();
    await login(page, email, PASSWORD, { remember: false });
    await page.goto(BASE + "/dashboard");
    expect(page.url().includes("/dashboard"), "con el navegador abierto pidió login");
    const state = await ctx.storageState();
    const marker = state.cookies.find((c) => c.name === "inverza-sesion");
    expect(marker && marker.expires <= 0, "falta la cookie de sesión del navegador o tiene vencimiento");
    const afterClose = { ...state, cookies: state.cookies.filter((c) => c.expires > 0) };
    const ctx2 = await newContext(browser, vp, { storageState: afterClose });
    const p2 = await ctx2.newPage();
    await p2.goto(BASE + "/dashboard");
    const url = p2.url();
    await ctx2.close();
    expect(url.includes("/login"), `tras cerrar y abrir el navegador siguió dentro: ${url}`);
    return "con el navegador abierto sigue dentro; al cerrarlo pide login";
  }, { page, vp, severidad: "Menor" });

  await auth.check("Logout: sale y /dashboard vuelve a pedir login", async () => {
    await page.goto(BASE + "/dashboard");
    if (vp === "movil") await page.getByRole("button", { name: /menú/i }).first().click();
    await page.getByRole("button", { name: "Cerrar sesión" }).first().click();
    await page.waitForURL((u) => !u.pathname.startsWith("/dashboard"), { timeout: 15000 });
    await page.goto(BASE + "/dashboard");
    expect(page.url().includes("/login"), `no redirigió a /login: ${page.url()}`);
  }, { page, vp });

  await auth.check("Rutas protegidas sin sesión redirigen", async () => {
    const bad = [];
    for (const r of ["/dashboard", "/dashboard?vista=gasto", "/cuentas", "/resumen", "/categorias", "/metas", "/recordatorios", "/reportes", "/perfil", "/importar", "/comentarios", "/usar-como-app"]) {
      const res = await page.request.get(BASE + r, { maxRedirects: 0 });
      const loc = res.headers()["location"] || "";
      if (!([302, 303, 307, 308].includes(res.status()) && loc.includes("/login"))) bad.push(`${r}→${res.status()}`);
    }
    const adm = await page.request.get(BASE + "/admin", { maxRedirects: 0 });
    if (![302, 303, 307, 308, 404].includes(adm.status())) bad.push(`/admin→${adm.status()}`);
    for (const r of ["/api/receipt/xxx", "/api/avatar/xxx"]) {
      const res = await page.request.get(BASE + r);
      if (res.status() === 200) bad.push(`${r}→200`);
    }
    expect(!bad.length, bad.join(", "));
  }, { page, vp, severidad: "Crítico" });

  await auth.check("Olvidé mi contraseña: no truena y el mensaje es neutral", async () => {
    const msgs = [];
    for (const e of [email, uniqueEmail("nadie")]) {
      await page.goto(BASE + "/forgot-password");
      await page.fill("#email", e);
      await page.locator('form button[type="submit"]').click();
      const p = page.getByText(/Si el correo existe/);
      await p.waitFor({ timeout: 10000 });
      msgs.push(await p.innerText());
    }
    expect(msgs[0] === msgs[1], "el mensaje cambia según exista o no la cuenta");
    return `Mensaje: «${msgs[0]}»`;
  }, { page, vp });

  await auth.check("Olvidé mi contraseña: el texto usa voseo (Ingresá) mezclado con tuteo", async () => {
    await page.goto(BASE + "/forgot-password");
    const t = await page.locator("body").innerText();
    expect(!/Ingresá|mandamos/.test(t), "subtítulo «Ingresá tu correo y te mandamos…» usa voseo; el resto de la app tutea");
  }, { page, vp, severidad: "Menor" });

  // ── Perfil (solo una vez por viewport, con la misma cuenta) ──
  console.log(`\n== Perfil (${vp})`);
  watch(page, perfil, vp);
  await login(page, email);

  await perfil.check("Cambiar nombre se refleja en el saludo", async () => {
    await page.goto(BASE + "/perfil");
    await healthCheck(page, perfil, vp, "/perfil");
    await page.fill("#name", "Nombre 😀 <b>x</b>");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForTimeout(1500);
    await page.goto(BASE + "/dashboard");
    const h = await page.locator("h1").first().innerText();
    expect(h.includes("Nombre 😀 <b>x</b>"), `saludo: «${h}»`);
    expect(!(await page.locator("h1 b").count()), "el HTML del nombre se interpretó");
  }, { page, vp });

  await perfil.check("Cambiar nombre: vacío / 1 letra rechazado", async () => {
    await page.goto(BASE + "/perfil");
    await page.evaluate(() => document.querySelectorAll("[required],[minlength]").forEach((e) => { e.removeAttribute("required"); e.removeAttribute("minlength"); }));
    await page.fill("#name", " ");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForTimeout(1500);
    const [u] = await D.q(`select name from "User" where email=$1`, [email]);
    expect(u.name && u.name.trim().length > 0, `se guardó nombre vacío: «${u.name}»`);
  }, { page, vp });

  const avatarCases = [];
  await perfil.check("Foto: archivo que no es imagen muestra error", async () => {
    const f = path.join(OUT, "no-imagen.png");
    fs.writeFileSync(f, "esto es texto, no una imagen");
    await page.goto(BASE + "/perfil");
    await page.waitForLoadState("networkidle"); // que la página ya responda al elegir archivo
    await page.locator('input[name="photo"]').setInputFiles(f);
    await page.getByRole("alert").first().waitFor({ timeout: 10000 });
    avatarCases.push(await page.getByRole("alert").first().innerText());
    const a = await D.q(`select 1 from "UserAvatar" a join "User" u on u.id=a."userId" where u.email=$1`, [email]);
    expect(!a.length, "se guardó un archivo que no es imagen como foto");
    return avatarCases.at(-1);
  }, { page, vp });

  await perfil.check("Foto: JPG enorme (≈6 MB) se reduce y se guarda", async () => {
    const src = fs.readFileSync(new URL("../public/landing/inicio.jpg", import.meta.url));
    const big = Buffer.concat([src, Buffer.alloc(6 * 1024 * 1024)]);
    const f = path.join(OUT, "enorme.jpg");
    fs.writeFileSync(f, big);
    await page.goto(BASE + "/perfil");
    await page.waitForLoadState("networkidle"); // que la página ya responda al elegir archivo
    await page.locator('input[name="photo"]').setInputFiles(f);
    await page.waitForTimeout(5000);
    const a = await D.q(`select length(a.data) n from "UserAvatar" a join "User" u on u.id=a."userId" where u.email=$1`, [email]);
    const alert = await page.getByRole("alert").allInnerTexts().catch(() => []);
    expect(a.length && a[0].n < 400000, `no se guardó (alerta: ${alert.join(" ") || "ninguna"})`);
    return `guardada en ${Math.round(a[0].n / 1024)} KB`;
  }, { page, vp });

  await perfil.check("Cambiar contraseña y volver a entrar con la nueva", async () => {
    await page.goto(BASE + "/perfil");
    await page.fill("#currentPassword", PASSWORD);
    await page.fill("#newPassword", PASSWORD + "x9");
    await page.fill("#confirmNewPassword", PASSWORD + "x9");
    await page.locator("form", { has: page.locator("#newPassword") }).locator('button[type="submit"]').click();
    await page.waitForURL("**/login**", { timeout: 15000 });
    await page.goto(BASE + "/login");
    await page.fill("#email", email);
    await page.fill("#password", PASSWORD);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByText("Correo o contraseña incorrectos").waitFor({ timeout: 8000 });
    await login(page, email, PASSWORD + "x9");
  }, { page, vp });

  await perfil.check("Borrar todos mis movimientos (con contraseña)", async () => {
    await addTx(page, { amount: 5 });
    const before = (await D.q(`select count(*)::int n from "Transaction" t join "User" u on u.id=t."userId" where u.email=$1`, [email]))[0].n;
    expect(before > 0, "no se pudo crear el movimiento previo");
    await page.goto(BASE + "/perfil");
    const open = page.getByRole("button", { name: /Borrar todos mis movimientos|Borrar mis movimientos/ }).first();
    if (await open.count()) await open.click();
    await page.locator("#resetPassword").fill(PASSWORD + "x9");
    await page.getByRole("button", { name: "Sí, borrar todo" }).click();
    await page.waitForTimeout(2500);
    const after = (await D.q(`select count(*)::int n from "Transaction" t join "User" u on u.id=t."userId" where u.email=$1`, [email]))[0].n;
    expect(after === 0, `quedan ${after} movimientos`);
  }, { page, vp });

  await perfil.check("Página de privacidad carga y menciona lo esencial", async () => {
    await page.goto(BASE + "/privacidad");
    await healthCheck(page, perfil, vp, "/privacidad");
    const t = await page.locator("body").innerText();
    expect(/No vendemos/.test(t) && /Cloudflare/.test(t), "faltan textos esperados");
  }, { page, vp });

  await perfil.check("Borrar cuenta: elimina todo y no deja entrar", async () => {
    await deleteAccountViaUI(page, email, PASSWORD + "x9");
    const u = await D.q(`select 1 from "User" where email=$1`, [email]);
    expect(!u.length, "el usuario sigue en la base");
    await page.goto(BASE + "/login");
    await page.fill("#email", email);
    await page.fill("#password", PASSWORD + "x9");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByText("Correo o contraseña incorrectos").waitFor({ timeout: 8000 });
  }, { page, vp, severidad: "Crítico" });

  await ctx.close();
}

auth.save();
perfil.save();
await D.end();
await browser.close();
