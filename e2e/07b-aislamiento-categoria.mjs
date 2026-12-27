// A (cont.). Borrar la categoría de A desde B con una categoría vacía de B; luego se borran ambas cuentas.
import path from "node:path";
import { BASE, OUT, Suite, db, expect, launch, newContext, watch, login, deleteAccountViaUI, register, uniqueEmail } from "./lib.mjs";
const s = new Suite("aislamiento-b");
const browser = await launch();
const D = await db();
const [a] = await D.q(`select id, email from "User" where email like 'e2e+aisA%' order by "createdAt" desc limit 1`);

const ctxA = await newContext(browser, "escritorio"); const pA = await ctxA.newPage();
const ctx = await newContext(browser, "escritorio"); const page = await ctx.newPage();
watch(page, s, "escritorio");
await login(pA, a.email);
const bEmail = uniqueEmail("aisB2"); await register(page, { email: bEmail }); const b = (await D.q(`select id, email from "User" where email=$1`, [bEmail]))[0];
// B crea una categoría vacía «Vacia B»
await page.goto(`${BASE}/categorias`);
await page.getByRole("button", { name: "+ Nueva categoría de gasto" }).click();
await page.locator('form input[name="name"]').first().fill("Vacia B");
await page.locator('form:has(input[name="name"]) button[type="submit"]').first().click();
await page.waitForTimeout(1500);
const catB = (await D.q(`select id from "Category" where "userId"=$1 and name='Vacia B'`, [b.id]))[0]?.id;
const catA = (await D.q(`select id from "Category" where "userId"=$1 and name='Comida'`, [a.id]))[0]?.id;
await s.check("Borrar la categoría de A (con movimientos) desde B", async () => {
  expect(catB && catA, `faltan categorías: B=${catB} A=${catA}`);
  let hits = 0;
  const h = async (route) => { const r = route.request(); const body = r.postData(); if (r.method() === "POST" && r.headers()["next-action"] && body?.includes(catB)) { hits++; return route.continue({ postData: body.split(catB).join(catA) }); } return route.continue(); };
  await page.route("**/*", h);
  const row = page.locator("div", { has: page.getByText("Vacia B", { exact: true }) }).filter({ has: page.getByRole("button", { name: "Eliminar categoría" }) }).last();
  await row.getByRole("button", { name: "Eliminar categoría" }).click();
  const c = page.getByRole("dialog").getByRole("button", { name: /Eliminar/ });
  if (await c.count()) await c.click();
  await page.waitForTimeout(2000);
  await page.unroute("**/*", h);
  const still = await D.q(`select 1 from "Category" where id=$1`, [catA]);
  expect(still.length === 1, "¡se borró la categoría de A!");
  expect(hits > 0, "inconcluso: no se pudo cambiar el ID");
  return `${hits} petición(es) alteradas; A sin cambios`;
}, { page, severidad: "Crítico" });
await page.goto(`${BASE}/perfil`);
await page.screenshot({ path: path.join(OUT, "capturas", "aislamiento-perfil-B.png"), fullPage: true });
await deleteAccountViaUI(page, b.email);
await pA.goto(BASE + "/perfil"); await pA.waitForTimeout(1500); console.log("url A antes de borrar:", pA.url().replace(BASE, "")); await pA.screenshot({ path: path.join(OUT, "capturas", "aislamiento-perfil-A.png") });
await deleteAccountViaUI(pA, a.email);
const left = await D.q(`select count(*)::int n from "User" where id in ($1,$2)`, [a.id, b.id]);
console.log("cuentas que quedan:", left[0].n);
s.save(); await D.end(); await browser.close();
