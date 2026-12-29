// A. Aislamiento entre usuarios. La cuenta B usa sus propias pantallas, pero en cada
// petición al servidor se cambia el ID de su objeto por el ID del objeto de A.
// Si A cambia, hay fuga (Crítico). Solo escritorio: no depende del tamaño de pantalla.
import { BASE, PASSWORD, Suite, db, expect, launch, newContext, watch, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";
import path from "node:path";
import { OUT } from "./lib.mjs";

const ais = new Suite("aislamiento");
const browser = await launch();
const D = await db();
const vp = "escritorio";

async function seed(page, tag) {
  // Movimiento con recibo, cuentas, tarjeta, transferencia, meta, recordatorio, presupuesto, regla
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  const f = txForm(page);
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await f.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
  await f.locator("#amount").fill("10");
  await f.locator("#description").fill(`secreto-${tag}`);
  await f.locator('input[name="receipt"]').setInputFiles(path.join(OUT, "chica.png"));
  await page.waitForTimeout(1200);
  await f.locator('button[type="submit"]').click();
  await page.waitForTimeout(1800);
  for (const [name, kind, bal] of [[`Banco ${tag}`, "Cuenta bancaria", 500], [`Caja ${tag}`, "Efectivo", 50]]) {
    await page.goto(`${BASE}/cuentas`);
    await page.getByRole("button", { name: /\+ Nueva cuenta|Crear mi primera cuenta/ }).first().click();
    await page.getByRole("button", { name: kind }).click();
    await page.locator("#wallet-name-new").fill(name);
    await page.locator("#wallet-balance-new").fill(String(bal));
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await page.waitForTimeout(1500);
  }
  await page.goto(`${BASE}/cuentas`);
  await page.getByRole("button", { name: "Transferir" }).first().click();
  await page.locator("#transfer-amount").fill("5");
  await page.locator("form", { has: page.locator("#transfer-amount") }).locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/metas`);
  await page.getByRole("button", { name: /\+ Nueva meta/ }).first().click();
  await page.locator("#goal-name").fill(`Meta ${tag}`);
  await page.locator("#goal-target").fill("100");
  await page.getByRole("button", { name: "Crear meta" }).click();
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/recordatorios`);
  await page.getByRole("button", { name: /\+ Nuevo recordatorio/ }).first().click();
  await page.locator("#reminder-title").fill(`Recordatorio ${tag}`);
  await page.locator("#reminder-dueDate").fill("2027-02-01");
  await page.getByRole("button", { name: "Crear recordatorio" }).click();
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: "+ Nueva regla" }).click();
  await page.locator("#rule-keyword").fill(`clave${tag}`);
  await page.locator("#rule-category").selectOption({ label: "Comida" });
  await page.locator("form", { has: page.locator("#rule-keyword") }).getByRole("button", { name: "Guardar" }).click();
  await page.waitForTimeout(1500);
}
async function ids(userId) {
  const one = async (sql) => (await D.q(sql, [userId]))[0];
  return {
    tx: await one(`select id, amount::text a from "Transaction" where "userId"=$1 and description like 'secreto-%'`),
    wallet: await one(`select id, name, archived from "Wallet" where "userId"=$1 and name like 'Banco %'`),
    wallet2: await one(`select id from "Wallet" where "userId"=$1 and name like 'Caja %'`),
    transfer: await one(`select id from "Transfer" where "userId"=$1`),
    goal: await one(`select id, "currentAmount"::text c, "targetAmount"::text t from "Goal" where "userId"=$1`),
    reminder: await one(`select id, title, status from "Reminder" where "userId"=$1 and "walletId" is null`),
    category: await one(`select id, name, type from "Category" where "userId"=$1 and name='Comida'`),
    rule: await one(`select id from "CategoryRule" where "userId"=$1`),
  };
}
async function snapshot(userId) {
  return JSON.stringify(await D.q(
    `select (select json_agg(t order by id) from (select id, amount, description, "categoryId", "walletId", date from "Transaction" where "userId"=$1) t) tx,
            (select json_agg(w order by id) from (select id, name, archived, "initialBalance" from "Wallet" where "userId"=$1) w) w,
            (select json_agg(r order by id) from (select id from "Transfer" where "userId"=$1) r) tr,
            (select json_agg(g order by id) from (select id, name, "currentAmount", "targetAmount" from "Goal" where "userId"=$1) g) g,
            (select json_agg(m order by id) from (select id, title, status, "dueDate" from "Reminder" where "userId"=$1) m) m,
            (select json_agg(c order by id) from (select id, name, type, color from "Category" where "userId"=$1) c) c,
            (select json_agg(b order by id) from (select id, amount, "categoryId" from "Budget" where "userId"=$1) b) b,
            (select json_agg(k order by id) from (select id, keyword from "CategoryRule" where "userId"=$1) k) k,
            (select count(*) from "Receipt" r join "Transaction" t on t.id=r."transactionId" where t."userId"=$1) rc`,
    [userId]
  ));
}

// Cuenta A
const ctxA = await newContext(browser, vp);
const pA = await ctxA.newPage();
const emailA = uniqueEmail("aisA");
await register(pA, { email: emailA });
const userA = (await D.q(`select id from "User" where email=$1`, [emailA]))[0].id;
await seed(pA, "A");
const A = await ids(userA);

// Cuenta B
const ctxB = await newContext(browser, vp);
const page = await ctxB.newPage();
watch(page, ais, vp);
const emailB = uniqueEmail("aisB");
await register(page, { email: emailB });
const userB = (await D.q(`select id from "User" where email=$1`, [emailB]))[0].id;
await seed(page, "B");
const B = await ids(userB);
const missing = Object.entries({ ...A }).filter(([, v]) => !v).map(([k]) => "A." + k).concat(Object.entries(B).filter(([, v]) => !v).map(([k]) => "B." + k));
if (missing.length) console.log("AVISO: faltan objetos sembrados:", missing.join(", "));

/** Ejecuta una acción de B cambiando sus IDs por los de A en el cuerpo de la petición al servidor. */
async function swapped(map, uiFn) {
  let hits = 0;
  const handler = async (route) => {
    const r = route.request();
    const body = r.postData();
    if (r.method() === "POST" && r.headers()["next-action"] && body) {
      let nb = body;
      for (const [from, to] of map) nb = nb.split(from).join(to);
      if (nb !== body) { hits++; return route.continue({ postData: nb }); }
    }
    return route.continue();
  };
  await page.route("**/*", handler);
  try { await uiFn(); await page.waitForTimeout(2000); } finally { await page.unroute("**/*", handler); }
  return hits;
}
async function attempt(name, map, uiFn) {
  await ais.check(name, async () => {
    const before = await snapshot(userA);
    const hits = await swapped(map, uiFn);
    const after = await snapshot(userA);
    expect(before === after, "¡los datos de A cambiaron!");
    expect(hits > 0, "inconcluso: la petición no llevaba el ID (no se pudo cambiar)");
    return `${hits} petición(es) alteradas; A sin cambios`;
  }, { page, vp, severidad: "Crítico" });
}
const dlg = () => page.getByRole("dialog").getByRole("button", { name: /Eliminar|Mover|Confirmar|Sí/ }).first();

// ── Lectura por URL directa ────────────────────────────────────────────────
await ais.check("B no ve el recibo de A (/api/receipt/<id de A>)", async () => {
  const r = await page.request.get(`${BASE}/api/receipt/${A.tx.id}`);
  expect(r.status() === 404 || r.status() === 401, `HTTP ${r.status()}`);
}, { page, vp, severidad: "Crítico" });
await ais.check("B no ve la foto de perfil de A (/api/avatar/<id de A>)", async () => {
  const r = await page.request.get(`${BASE}/api/avatar/${userA}`);
  expect(r.status() === 404 || r.status() === 401, `HTTP ${r.status()}`);
}, { page, vp, severidad: "Crítico" });
await ais.check("Ninguna pantalla de B muestra datos de A", async () => {
  const leaks = [];
  for (const p of ["/dashboard", "/dashboard?vista=gasto", "/resumen", "/reportes", "/cuentas", "/categorias", "/metas", "/recordatorios", "/importar"]) {
    await page.goto(BASE + p);
    const html = await page.content();
    for (const [k, v] of [["movimiento", "secreto-A"], ["cuenta", "Banco A"], ["meta", "Meta A"], ["recordatorio", "Recordatorio A"], ["regla", "claveA"], ["id", A.tx.id], ["id", A.wallet.id]]) if (html.includes(v)) leaks.push(`${p}: ${k} ${v}`);
  }
  expect(!leaks.length, leaks.join(" · "));
}, { page, vp, severidad: "Crítico" });
await ais.check("B: exportar todo el historial no incluye datos de A", async () => {
  await page.goto(`${BASE}/reportes`);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Todo el historial/ }).click()]);
  const p = path.join(OUT, "descargas", "aislamiento-B.csv");
  await dl.saveAs(p);
  const txt = (await import("node:fs")).readFileSync(p, "utf8");
  expect(!txt.includes("secreto-A"), "el CSV de B trae movimientos de A");
}, { page, vp, severidad: "Crítico" });

// ── Escritura con IDs de A (acciones del servidor) ─────────────────────────
const txRow = () => page.locator("li", { hasText: "secreto-B" }).first();
await attempt("Editar movimiento de A", [[B.tx.id, A.tx.id]], async () => {
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  await txRow().getByRole("button", { name: "Editar" }).click();
  await page.locator(`#edit-amount-${B.tx.id}`).fill("777");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
});
await attempt("Quitar el recibo del movimiento de A (editar con «quitar foto»)", [[B.tx.id, A.tx.id]], async () => {
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  await txRow().getByRole("button", { name: "Editar" }).click();
  const box = page.locator('input[name="removeReceipt"]');
  if (await box.count()) await box.check(); else await page.getByRole("button", { name: "Quitar" }).first().click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
});
await attempt("Borrar movimiento de A", [[B.tx.id, A.tx.id]], async () => {
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  await txRow().getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
});
await attempt("Crear movimiento en la cuenta y categoría de A", [[B.wallet.id, A.wallet.id], [B.category.id, A.category.id]], async () => {
  await page.goto(`${BASE}/dashboard?vista=gasto`);
  const f = txForm(page);
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await f.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
  await f.locator("button[aria-pressed]").filter({ hasText: /Banco B/ }).first().click();
  await f.locator("#amount").fill("1");
  await f.locator("#description").fill("intruso");
  await f.locator('button[type="submit"]').click();
});
await attempt("Editar cuenta de A", [[B.wallet.id, A.wallet.id]], async () => {
  await page.goto(`${BASE}/cuentas`);
  await page.locator("div.p-5", { has: page.locator("p", { hasText: /^Banco B$/ }) }).first().getByRole("button", { name: "Editar" }).click();
  await page.locator(`#wallet-name-${B.wallet.id}`).fill("Hackeada");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
});
await attempt("Archivar cuenta de A", [[B.wallet.id, A.wallet.id]], async () => {
  await page.goto(`${BASE}/cuentas`);
  await page.locator("div.p-5", { has: page.locator("p", { hasText: /^Banco B$/ }) }).first().getByRole("button", { name: "Archivar" }).click();
});
// des-archivar B si quedó archivada
await D.q(`update "Wallet" set archived=false where id=$1`, [B.wallet.id]);
await attempt("Transferir entre cuentas de A", [[B.wallet.id, A.wallet.id], [B.wallet2.id, A.wallet2.id]], async () => {
  await page.goto(`${BASE}/cuentas`);
  await page.getByRole("button", { name: "Transferir" }).first().click();
  await page.locator("#transfer-amount").fill("3");
  await page.locator("form", { has: page.locator("#transfer-amount") }).locator('button[type="submit"]').click();
});
await attempt("Borrar transferencia de A", [[B.transfer.id, A.transfer.id]], async () => {
  await page.goto(`${BASE}/cuentas`);
  await page.getByRole("button", { name: "Eliminar transferencia" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
});
await attempt("Borrar cuenta de A", [[B.wallet.id, A.wallet.id]], async () => {
  await page.goto(`${BASE}/cuentas`);
  await page.locator("div.p-5", { has: page.locator("p", { hasText: /^Banco B$/ }) }).first().getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
});
const goalCard = () => page.locator("div", { has: page.getByRole("button", { name: "Editar meta" }) }).filter({ hasText: "Meta B" }).last();
await attempt("Aportar a la meta de A", [[B.goal.id, A.goal.id]], async () => {
  await page.goto(`${BASE}/metas`);
  await goalCard().getByRole("button", { name: "+ Agregar fondos" }).click();
  await page.locator(`#contribute-${B.goal.id}`).fill("50");
  await page.locator("form", { has: page.locator(`#contribute-${B.goal.id}`) }).getByRole("button", { name: "Agregar" }).click();
});
await attempt("Editar la meta de A", [[B.goal.id, A.goal.id]], async () => {
  await page.goto(`${BASE}/metas`);
  await goalCard().getByRole("button", { name: "Editar meta" }).click();
  await page.locator(`#edit-goal-target-${B.goal.id}`).fill("1");
  await page.locator("form", { has: page.locator(`#edit-goal-target-${B.goal.id}`) }).locator('button[type="submit"]').click();
});
await attempt("Borrar la meta de A", [[B.goal.id, A.goal.id]], async () => {
  await page.goto(`${BASE}/metas`);
  await goalCard().getByRole("button", { name: "Eliminar meta" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
});
const remRow = () => page.locator("li, div", { has: page.getByRole("button", { name: "Eliminar" }) }).filter({ hasText: "Recordatorio B" }).last();
await attempt("Marcar pagado el recordatorio de A", [[B.reminder.id, A.reminder.id]], async () => {
  await page.goto(`${BASE}/recordatorios`);
  await remRow().getByRole("button", { name: "Marcar como pagado" }).click();
});
await attempt("Editar el recordatorio de A", [[B.reminder.id, A.reminder.id]], async () => {
  await page.goto(`${BASE}/recordatorios`);
  await remRow().getByRole("button", { name: "Editar" }).click();
  await page.locator(`#reminder-title-${B.reminder.id}`).fill("hackeado");
  await page.locator("form", { has: page.locator(`#reminder-title-${B.reminder.id}`) }).locator('button[type="submit"]').click();
});
await attempt("Borrar el recordatorio de A", [[B.reminder.id, A.reminder.id]], async () => {
  await page.goto(`${BASE}/recordatorios`);
  await remRow().getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
});
await attempt("Poner presupuesto a la categoría de A", [[B.category.id, A.category.id]], async () => {
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: /Poner presupuesto/ }).first().click();
  await page.locator(`#budget-${B.category.id}`).fill("123");
  await page.locator("form", { has: page.locator(`#budget-${B.category.id}`) }).getByRole("button", { name: "Guardar" }).click();
});
await attempt("Crear regla con la categoría de A", [[B.category.id, A.category.id]], async () => {
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: "+ Nueva regla" }).click();
  await page.locator("#rule-keyword").fill("intrusa");
  await page.locator("#rule-category").selectOption({ label: "Comida" });
  await page.locator("form", { has: page.locator("#rule-keyword") }).getByRole("button", { name: "Guardar" }).click();
});
await attempt("Borrar la regla de A", [[B.rule.id, A.rule.id]], async () => {
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: /Eliminar regla claveb/i }).click();
  const c = page.getByRole("dialog").getByRole("button", { name: /Eliminar/ });
  if (await c.count()) await c.click();
});
await attempt("Editar la categoría de A", [[B.category.id, A.category.id]], async () => {
  await page.goto(`${BASE}/categorias`);
  const row = page.locator("li, div", { has: page.getByRole("button", { name: "Editar categoría" }) }).filter({ hasText: /^\s*Comida/ }).last();
  await page.getByRole("button", { name: "Editar categoría" }).first().click();
  const name = page.locator(`form:has(input[name="id"][value="${B.category.id}"]) input[name="name"]`);
  await name.fill("Hackeada");
  await page.locator(`form:has(input[name="id"][value="${B.category.id}"]) button[type="submit"]`).click();
});
await attempt("Mover la categoría de A a ingresos", [[B.category.id, A.category.id]], async () => {
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: /Mover a categorías de/ }).first().click();
  await dlg().click();
});
// «Borrar la categoría de A»: en 07b (aquí la categoría de B tiene movimientos y el botón está desactivado).
await attempt("Importar movimientos en la categoría de A", [[B.category.id, A.category.id]], async () => {
  const fs = await import("node:fs");
  const p = path.join(OUT, "csv", "aislamiento.csv");
  fs.writeFileSync(p, "Fecha,Descripción,Monto\n2026-12-21,importado intruso,-4\n");
  await page.goto(`${BASE}/importar`);
  await page.waitForLoadState("networkidle"); // que la página ya responda al elegir archivo
  await page.locator("#import-file").setInputFiles(p);
  await page.waitForTimeout(1200);
  await page.locator("#map-def-exp").selectOption({ label: "Comida" }).catch(() => {});
  await page.getByRole("button", { name: /^Importar \d+/ }).click();
});

// Limpieza: ambas cuentas se borran desde la app
await deleteAccountViaUI(page, emailB);
await deleteAccountViaUI(pA, emailA);
ais.save();
await D.end();
await browser.close();
