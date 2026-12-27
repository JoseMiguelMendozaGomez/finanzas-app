// 9. Cuentas y tarjetas · 10. Transferencias · B. Cuadre de números
import { BASE, Suite, db, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";

const cue = new Suite("cuentas");
const tra = new Suite("transferencias");
const cua = new Suite("cuadre");
const browser = await launch();
const D = await db();

const money = (n) => "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const norm = (s) => s.replace(/\s+/g, " ");

async function openNew(page) {
  await page.goto(`${BASE}/cuentas`, { waitUntil: "domcontentloaded" });
  const btn = page.getByRole("button", { name: /\+ Nueva cuenta|Crear mi primera cuenta/ }).first();
  await btn.click();
  return page.locator("form", { has: page.locator("#wallet-name-new") });
}
async function createWallet(page, { name, kind = "Cuenta bancaria", balance, limit, statement, payment }) {
  const f = await openNew(page);
  await f.getByRole("button", { name: kind }).click();
  await f.locator("#wallet-name-new").fill(name);
  if (balance !== undefined) await f.locator("#wallet-balance-new").fill(String(balance));
  if (limit !== undefined) await f.locator("#wallet-limit-new").fill(String(limit));
  if (statement !== undefined) await f.locator("#wallet-statement-new").fill(String(statement));
  if (payment !== undefined) await f.locator("#wallet-payment-new").fill(String(payment));
  await f.getByRole("button", { name: "Crear cuenta" }).click();
  await page.waitForTimeout(1600);
  return f;
}
async function addTx(page, { vista = "gasto", category, amount, wallet, description }) {
  await page.goto(`${BASE}/dashboard?vista=${vista}`, { waitUntil: "domcontentloaded" });
  const form = txForm(page);
  await form.waitFor();
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await form.locator('button[type="button"]').filter({ hasText: new RegExp(`^\\s*${category}\\s*$`) }).first().click();
  if (wallet) await form.locator("button[aria-pressed]").filter({ hasText: new RegExp(`^\\s*${wallet}\\s*$`) }).first().click();
  await form.locator("#amount").fill(String(amount));
  if (description) await form.locator("#description").fill(description);
  await form.locator('button[type="submit"]').click();
  await page.waitForTimeout(1600);
}
async function transfer(page, { from, to, amount, note, viaPay }) {
  if (!viaPay) {
    await page.goto(`${BASE}/cuentas`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Transferir/ }).first().click();
  }
  const f = page.locator("form", { has: page.locator("#transfer-amount") });
  await f.waitFor();
  if (from) await f.locator("#transfer-from").selectOption({ label: from }).catch(async () => f.locator("#transfer-from").selectOption({ label: new RegExp(from) }));
  if (to) await f.locator("#transfer-to").selectOption({ label: to }).catch(async () => f.locator("#transfer-to").selectOption({ label: new RegExp(to) }));
  if (amount !== undefined) await f.locator("#transfer-amount").fill(String(amount));
  if (note) await f.locator("#transfer-note").fill(note);
  await f.locator('button[type="submit"]').click();
  await page.waitForTimeout(1600);
  return f;
}
const walletCard = (page, name) => page.locator("div.p-5", { has: page.locator("p", { hasText: new RegExp(`^${name}$`) }) }).first();

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Cuentas (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  for (const s of [cue, tra, cua]) watch(page, s, vp);
  const email = uniqueEmail("cue");
  await register(page, { email });
  const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
  const W = async () => D.q(`select id, name, kind, "initialBalance"::text ib, "creditLimit"::text cl, "statementDay" sd, "paymentDay" pd from "Wallet" where "userId"=$1`, [userId]);

  await cue.check("Sin cuentas: pantalla vacía con botón para crear la primera", async () => {
    await page.goto(`${BASE}/cuentas`);
    await page.getByRole("button", { name: /Crear mi primera cuenta|\+ Nueva cuenta/ }).first().waitFor();
    await healthCheck(page, cue, vp, "cuentas vacía");
  }, { page, vp });

  await cue.check("Crear cuenta bancaria con saldo 1000", async () => {
    await createWallet(page, { name: "Banco E2E", kind: "Cuenta bancaria", balance: 1000 });
    const w = (await W()).find((x) => x.name === "Banco E2E");
    expect(w && w.ib === "1000.00" && w.kind === "BANK", `quedó ${JSON.stringify(w)}`);
  }, { page, vp });
  await cue.check("Crear efectivo con saldo 50", async () => {
    await createWallet(page, { name: "Efectivo E2E", kind: "Efectivo", balance: 50 });
    expect((await W()).some((x) => x.name === "Efectivo E2E" && x.ib === "50.00"), "no se creó");
  }, { page, vp });
  await cue.check("Crear tarjeta con límite 500, corte 15 y pago 5", async () => {
    await createWallet(page, { name: "Tarjeta E2E", kind: "Tarjeta de crédito", balance: 0, limit: 500, statement: 15, payment: 5 });
    const w = (await W()).find((x) => x.name === "Tarjeta E2E");
    expect(w && w.cl === "500.00" && w.sd === 15 && w.pd === 5, `quedó ${JSON.stringify(w)}`);
    const r = await D.q(`select title from "Reminder" where "userId"=$1 and "walletId"=$2`, [userId, w.id]);
    expect(r.length === 1, "no creó el recordatorio de pago de la tarjeta");
    await healthCheck(page, cue, vp, "cuentas con tarjeta");
  }, { page, vp });
  await cue.check("Nombre repetido se rechaza", async () => {
    await createWallet(page, { name: "Banco E2E", kind: "Cuenta bancaria", balance: 1 });
    await page.getByText(/Ya tienes una cuenta con ese nombre/).waitFor({ timeout: 4000 });
  }, { page, vp, severidad: "Menor" });
  await cue.check("Día de corte 32 se rechaza", async () => {
    const f = await createWallet(page, { name: "Tarjeta mala", kind: "Tarjeta de crédito", balance: 0, statement: 32, payment: 0 });
    expect(!(await W()).some((x) => x.name === "Tarjeta mala"), "se creó con día 32");
    await f.locator("#wallet-name-new").waitFor({ timeout: 2000 });
  }, { page, vp, severidad: "Menor" });
  await cue.check("Editar cuenta: cambiar nombre", async () => {
    await page.goto(`${BASE}/cuentas`);
    await walletCard(page, "Efectivo E2E").getByRole("button", { name: "Editar" }).click();
    const w = (await W()).find((x) => x.name === "Efectivo E2E");
    await page.locator(`#wallet-name-${w.id}`).fill("Billetera E2E");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForTimeout(1500);
    expect((await W()).some((x) => x.name === "Billetera E2E"), "no se renombró");
  }, { page, vp });

  // Movimientos ligados a cuentas
  await addTx(page, { vista: "ingreso", category: "Salario", amount: 2000, wallet: "Banco E2E", description: "sueldo e2e" });
  await addTx(page, { category: "Comida", amount: 300, wallet: "Banco E2E", description: "super e2e" });
  await addTx(page, { category: "Comida", amount: "120.55", wallet: "Tarjeta E2E", description: "cena tarjeta" });

  await cue.check("Gastar por encima del límite de la tarjeta (600 con límite 500)", async () => {
    await addTx(page, { category: "Transporte", amount: 600, wallet: "Tarjeta E2E", description: "pasaje caro" });
    const t = await D.q(`select 1 from "Transaction" where "userId"=$1 and description='pasaje caro'`, [userId]);
    expect(t.length === 1, "no se guardó");
    await page.goto(`${BASE}/cuentas`);
    const txt = norm(await walletCard(page, "Tarjeta E2E").innerText());
    return `se acepta sin aviso al registrar; la tarjeta muestra: «${txt.slice(0, 160)}»`;
  }, { page, vp, severidad: "Menor" });

  await tra.check("Transferir 200 de Banco a Billetera", async () => {
    await transfer(page, { from: "Banco E2E", to: "Billetera E2E", amount: 200, note: "retiro cajero" });
    const t = await D.q(`select amount::text a from "Transfer" where "userId"=$1`, [userId]);
    expect(t.length === 1 && t[0].a === "200.00", `transferencias: ${JSON.stringify(t)}`);
  }, { page, vp });
  await tra.check("Misma cuenta origen y destino se rechaza", async () => {
    const f = await transfer(page, { from: "Banco E2E", to: "Banco E2E", amount: 5 });
    const n = (await D.q(`select count(*)::int n from "Transfer" where "userId"=$1`, [userId]))[0].n;
    expect(n === 1, "se guardó una transferencia a la misma cuenta");
    const body = await page.locator("body").innerText();
    expect(/dos cuentas distintas/.test(body) || !(await f.locator("#transfer-to option", { hasText: "Banco E2E" }).count()), "no hay mensaje");
  }, { page, vp });
  await tra.check("Transferir más de lo que hay (Billetera tiene 250, se mandan 9000)", async () => {
    await transfer(page, { from: "Billetera E2E", to: "Banco E2E", amount: 9000 });
    const n = (await D.q(`select count(*)::int n from "Transfer" where "userId"=$1 and amount=9000`, [userId]))[0].n;
    if (n) {
      await page.goto(`${BASE}/cuentas`);
      const txt = norm(await walletCard(page, "Billetera E2E").innerText());
      // se deja registrado y se borra para no afectar el cuadre
      const id = (await D.q(`select id from "Transfer" where "userId"=$1 and amount=9000`, [userId]))[0].id;
      await page.getByRole("button", { name: "Eliminar transferencia" }).first().waitFor();
      await D.q(`delete from "Transfer" where id=$1`, [id]);
      return `se acepta sin aviso; la billetera queda en «${txt}»`;
    }
    return "rechazada";
  }, { page, vp, severidad: "Menor" });

  await cue.check("Pagar tarjeta parcial (100) desde el botón «Pagar tarjeta»", async () => {
    await page.goto(`${BASE}/cuentas`);
    await walletCard(page, "Tarjeta E2E").getByRole("button", { name: "Pagar tarjeta" }).click();
    const f = page.locator("form", { has: page.locator("#transfer-amount") });
    const preset = await f.locator("#transfer-amount").inputValue();
    const to = await f.locator("#transfer-to option:checked").innerText();
    await transfer(page, { viaPay: true, from: "Banco E2E", amount: 100 });
    const t = await D.q(`select amount::text a from "Transfer" t join "Wallet" w on w.id=t."toWalletId" where t."userId"=$1 and w.name='Tarjeta E2E'`, [userId]);
    expect(t.length === 1 && t[0].a === "100.00", `pagos: ${JSON.stringify(t)}`);
    return `monto sugerido ${preset}, destino «${to}»`;
  }, { page, vp });

  // ── B. Cuadre ────────────────────────────────────────────────────────────
  const exp = { banco: 1000 + 2000 - 300 - 200 - 100, billetera: 50 + 200, deuda: 120.55 + 600 - 100 };
  exp.neto = exp.banco + exp.billetera - exp.deuda;
  await cua.check(`Saldos en /cuentas: Banco ${money(exp.banco)}, Billetera ${money(exp.billetera)}, deuda tarjeta ${money(exp.deuda)}`, async () => {
    await page.goto(`${BASE}/cuentas`);
    const b = norm(await walletCard(page, "Banco E2E").innerText());
    const e = norm(await walletCard(page, "Billetera E2E").innerText());
    const t = norm(await walletCard(page, "Tarjeta E2E").innerText());
    const errs = [];
    if (!b.includes(money(exp.banco))) errs.push(`Banco: «${b}»`);
    if (!e.includes(money(exp.billetera))) errs.push(`Billetera: «${e}»`);
    if (!t.includes(money(exp.deuda))) errs.push(`Tarjeta: «${t.slice(0, 120)}»`);
    expect(!errs.length, errs.join(" | "));
  }, { page, vp, severidad: "Crítico" });
  await cua.check(`«Tu dinero hoy» = ${money(exp.neto)}`, async () => {
    const txt = norm(await page.getByText("Tu dinero hoy").locator("..").innerText());
    expect(txt.includes(money(exp.neto)), `muestra «${txt}»`);
  }, { page, vp, severidad: "Crítico" });
  await cua.check("Dashboard: ingresos 2,000.00 y gastos 1,020.55 del mes", async () => {
    await page.goto(`${BASE}/dashboard`);
    await healthCheck(page, cua, vp, "dashboard con datos");
    const txt = norm(await page.locator("main").innerText());
    const miss = ["$2,000.00", "$1,020.55"].filter((m) => !txt.includes(m));
    expect(!miss.length, `no aparece ${miss.join(", ")} en el dashboard`);
    return txt.includes("$979.45") ? "balance $979.45 visible" : "balance $979.45 no visible";
  }, { page, vp, severidad: "Crítico" });
  await cua.check("Resumen: totales del mes cuadran", async () => {
    await page.goto(`${BASE}/resumen`);
    await healthCheck(page, cua, vp, "resumen con datos");
    const txt = norm(await page.locator("main").innerText());
    const miss = ["$2,000.00", "$1,020.55"].filter((m) => !txt.includes(m));
    expect(!miss.length, `no aparece ${miss.join(", ")} en el resumen`);
  }, { page, vp, severidad: "Crítico" });
  await cua.check("Reportes: totales del mes cuadran", async () => {
    await page.goto(`${BASE}/reportes`);
    await healthCheck(page, cua, vp, "reportes con datos");
    const txt = norm(await page.locator("main").innerText());
    const miss = ["$2,000.00", "$1,020.55"].filter((m) => !txt.includes(m));
    expect(!miss.length, `no aparece ${miss.join(", ")} en reportes`);
  }, { page, vp, severidad: "Crítico" });

  await tra.check("Borrar la transferencia de 200: los saldos vuelven", async () => {
    await page.goto(`${BASE}/cuentas`);
    const id = (await D.q(`select id from "Transfer" where "userId"=$1 and amount=200`, [userId]))[0].id;
    const rowT = page.locator("li", { hasText: "$200.00" }).first();
    await rowT.getByRole("button", { name: "Eliminar transferencia" }).click();
    const dlg = page.getByRole("dialog");
    const dlgText = (await dlg.innerText()).replace(/s+/g, " ");
    expect(/200/.test(dlgText), `el diálogo no menciona el monto: «${dlgText}»`);
    await dlg.getByRole("button", { name: "Eliminar" }).click();
    await page.waitForTimeout(1500);
    const still = await D.q(`select 1 from "Transfer" where id=$1`, [id]);
    expect(!still.length, "no se borró");
    await page.reload();
    const b = norm(await walletCard(page, "Banco E2E").innerText());
    const e = norm(await walletCard(page, "Billetera E2E").innerText());
    expect(b.includes(money(exp.banco + 200)) && e.includes(money(exp.billetera - 200)), `Banco «${b}», Billetera «${e}»`);
    return "pide confirmación con el monto y luego se borra";
  }, { page, vp });

  await cue.check("Pagar más de la deuda (5000): ¿qué pasa?", async () => {
    await page.goto(`${BASE}/cuentas`);
    await walletCard(page, "Tarjeta E2E").getByRole("button", { name: "Pagar tarjeta" }).click();
    await transfer(page, { viaPay: true, from: "Banco E2E", amount: 5000 });
    await page.reload();
    const t = norm(await walletCard(page, "Tarjeta E2E").innerText());
    const n = (await D.q(`select count(*)::int n from "Transfer" where "userId"=$1 and amount=5000`, [userId]))[0].n;
    const b = norm(await walletCard(page, "Banco E2E").innerText());
    await D.q(`delete from "Transfer" where "userId"=$1 and amount=5000`, [userId]);
    return n ? `se acepta sin aviso; tarjeta «${t.slice(0, 80)}», banco «${b}»` : "rechazado";
  }, { page, vp, severidad: "Menor" });

  await cue.check("Pagar tarjeta desde cuenta sin saldo (Billetera en 50 paga 9000)", async () => {
    await page.goto(`${BASE}/cuentas`);
    await walletCard(page, "Tarjeta E2E").getByRole("button", { name: "Pagar tarjeta" }).click();
    await transfer(page, { viaPay: true, from: "Billetera E2E", amount: 9000 });
    const n = (await D.q(`select count(*)::int n from "Transfer" where "userId"=$1 and amount=9000`, [userId]))[0].n;
    await D.q(`delete from "Transfer" where "userId"=$1 and amount=9000`, [userId]);
    return n ? "se acepta y deja la billetera en negativo, sin aviso" : "rechazado";
  }, { page, vp, severidad: "Menor" });

  await cue.check("Borrar cuenta con movimientos: los movimientos quedan «sin cuenta»", async () => {
    await page.goto(`${BASE}/cuentas`);
    await walletCard(page, "Banco E2E").getByRole("button", { name: "Eliminar" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
    await page.waitForTimeout(1800);
    const w = (await W()).find((x) => x.name === "Banco E2E");
    expect(!w, "la cuenta sigue");
    const t = await D.q(`select "walletId" from "Transaction" where "userId"=$1 and description in ('sueldo e2e','super e2e')`, [userId]);
    expect(t.length === 2 && t.every((x) => x.walletId === null), `movimientos: ${JSON.stringify(t)}`);
    const tr = await D.q(`select count(*)::int n from "Transfer" where "userId"=$1`, [userId]);
    return `transferencias que quedan: ${tr[0].n}`;
  }, { page, vp });

  await deleteAccountViaUI(page, email);
  await ctx.close();
}
for (const s of [cue, tra, cua]) s.save();
await D.end();
await browser.close();
