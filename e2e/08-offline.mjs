// 7. Cola sin conexión: crear sin red, recargar, reconectar → se sube UNA vez. Rechazo del servidor.
import { BASE, Suite, db, expect, launch, newContext, watch, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";

const off = new Suite("offline");
const browser = await launch();
const D = await db();

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Offline (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, off, vp, [/ERR_INTERNET_DISCONNECTED/, /Failed to fetch/]);
  const email = uniqueEmail("off");
  await register(page, { email });
  const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
  const count = async (like) => (await D.q(`select count(*)::int n from "Transaction" where "userId"=$1 and description like $2`, [userId, like]))[0].n;

  // Categoría existente (sin red solo se pueden usar las que ya existen)
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  let f = txForm(page);
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await f.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
  await f.locator("#amount").fill("1");
  await f.locator("#description").fill("base online");
  await f.locator('button[type="submit"]').click();
  await page.waitForTimeout(1800);
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  await page.evaluate(async () => { await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 8000))]); });
  await page.waitForTimeout(4000); // precache de páginas para usar sin red

  const addOffline = async (amount, desc) => {
    f = txForm(page);
    await f.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
    await f.locator("#amount").fill(amount);
    await f.locator("#description").fill(desc);
    await f.getByRole("button", { name: /Guardar sin conexión/ }).click();
    await page.waitForTimeout(800);
  };

  await off.check("Sin red: el formulario cambia a «Guardar sin conexión» y guarda 2 en la cola", async () => {
    await ctx.setOffline(true);
    await page.waitForTimeout(800);
    await f.getByRole("button", { name: /Guardar sin conexión/ }).waitFor({ timeout: 5000 });
    await addOffline("11.11", "offline uno");
    await addOffline("22.22", "offline dos");
    const pend = await page.locator("li", { hasText: /offline (uno|dos)/ }).count();
    expect(pend === 2, `la lista muestra ${pend} pendientes`);
    expect((await count("offline %")) === 0, "llegaron al servidor estando sin red");
  }, { page, vp });

  await off.check("Sin red: recargar la página conserva los pendientes", async () => {
    await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(2500);
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const pend = await page.locator("li", { hasText: /offline (uno|dos)/ }).count();
    expect(pend === 2, `tras recargar se ven ${pend} pendientes; página: «${body.slice(0, 160)}»`);
  }, { page, vp });

  await off.check("Reconectar con dos pestañas abiertas: se suben UNA sola vez", async () => {
    const p2 = await ctx.newPage();
    await p2.goto(`${BASE}/dashboard?vista=gasto`).catch(() => {});
    await ctx.setOffline(false);
    await page.waitForTimeout(7000);
    await p2.close();
    const n1 = await count("offline uno"), n2 = await count("offline dos");
    expect(n1 === 1 && n2 === 1, `en la base: uno=${n1}, dos=${n2}`);
    await page.reload();
    await page.waitForTimeout(2000);
    const n1b = await count("offline uno"), n2b = await count("offline dos");
    expect(n1b === 1 && n2b === 1, `tras recargar: uno=${n1b}, dos=${n2b}`);
    const pendBadge = (await page.locator("body").innerText()).match(/(\d+) pendiente/);
    return pendBadge ? `aviso visible: ${pendBadge[0]}` : "sin pendientes";
  }, { page, vp, severidad: "Crítico" });

  await off.check("Sin red: un monto 0 se frena en el formulario y no entra a la cola", async () => {
    await page.goto(`${BASE}/dashboard?vista=gasto`);
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.waitForTimeout(800);
    await addOffline("0", "offline cero");
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const listed = await page.locator("li", { hasText: "offline cero" }).count();
    expect(listed === 0, "el monto 0 quedó en la cola");
    expect(/monto mayor a 0/i.test(body), "no se avisa por qué no se guardó");
    await ctx.setOffline(false);
    await page.waitForTimeout(1500);
  }, { page, vp });

  await off.check("Si el servidor rechaza un pendiente (fecha imposible), se avisa y no se pierde en silencio", async () => {
    // El formulario ya no deja crear pendientes inválidos, así que se mete uno
    // directo en la cola, como si viniera de una versión vieja de la app.
    const cat = (await D.q(`select id, name, icon from "Category" where "userId"=$1 and name='Comida'`, [userId]))[0];
    await page.goto(`${BASE}/dashboard?vista=gasto`);
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.waitForTimeout(800);
    await page.evaluate(async (c) => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open("inverza-offline", 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      await new Promise((res, rej) => {
        const tx = db.transaction("pending-transactions", "readwrite");
        tx.objectStore("pending-transactions").add({ localId: crypto.randomUUID(), type: "EXPENSE", amount: "7", date: "2026-02-30", description: "offline rechazado", categoryId: c.id, categoryName: c.name, categoryIcon: c.icon, isRecurring: false, createdAt: Date.now() });
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    }, cat);
    await addOffline("5", "offline bueno");
    await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
    await page.waitForTimeout(2500);
    await ctx.setOffline(false);
    await page.waitForTimeout(7000);
    const rej = await count("offline rechazado"), good = await count("offline bueno");
    const row = page.locator("li", { hasText: "offline rechazado" });
    const rowText = (await row.count()) ? (await row.first().innerText()).replace(/\s+/g, " ") : "";
    expect(good === 1, `el bueno se subió ${good} veces`);
    expect(rej === 0, `el servidor guardó la fecha imposible (${rej})`);
    expect(/No se guardó/.test(rowText) && /Fecha no válida/.test(rowText), `la fila no avisa el motivo: «${rowText}»`);
    await page.waitForTimeout(3000);
    expect((await count("offline rechazado")) === 0 && (await row.count()) === 1, "el rechazado se reintentó o desapareció");
    return rowText;
  }, { page, vp, severidad: "Importante" });

  await deleteAccountViaUI(page, email);
  await ctx.close();
}
off.save();
await D.end();
await browser.close();
