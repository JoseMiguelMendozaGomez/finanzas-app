// 11. Presupuestos · 12. Metas · 13. Recordatorios · D. Concurrencia (dos pestañas)
import { BASE, Suite, db, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";

const pre = new Suite("presupuestos");
const met = new Suite("metas");
const rem = new Suite("recordatorios");
const con = new Suite("concurrencia");
const browser = await launch();
const D = await db();
const norm = (s) => s.replace(/\s+/g, " ");

async function addTx(page, { vista = "gasto", category, amount, date, description }) {
  await page.goto(`${BASE}/dashboard?vista=${vista}`, { waitUntil: "domcontentloaded" });
  const form = txForm(page);
  await form.waitFor();
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await form.locator('button[type="button"]').filter({ hasText: new RegExp(`^\\s*${category}\\s*$`) }).first().click();
  await form.locator("#amount").fill(String(amount));
  if (date) await form.locator("#date").fill(date);
  if (description) await form.locator("#description").fill(description);
  await form.locator('button[type="submit"]').click();
  await page.waitForTimeout(1600);
}
const catRow = (page, name) => page.locator("li, div.rounded-2xl > div, div", { has: page.locator(`text="${name}"`) }).filter({ has: page.getByRole("button", { name: /Poner presupuesto|Cambiar/ }) }).last();
const goalCard = (page, name) => page.locator("div", { has: page.getByRole("button", { name: "Editar meta" }) }).filter({ hasText: name }).last();

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Planes (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  for (const s of [pre, met, rem, con]) watch(page, s, vp);
  const email = uniqueEmail("plan");
  await register(page, { email });
  const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
  const [Y, M] = today.split("-").map(Number);
  const prevMonth = `${M === 1 ? Y - 1 : Y}-${String(M === 1 ? 12 : M - 1).padStart(2, "0")}-15`;

  // ── 11. Presupuestos ────────────────────────────────────────────────────
  await addTx(page, { category: "Comida", amount: 80, description: "comida mes" });
  await addTx(page, { category: "Transporte", amount: 10, description: "bus mes" });
  await addTx(page, { category: "Comida", amount: 500, date: prevMonth, description: "comida mes pasado" });
  // Una categoría sin gasto este mes: Salud (se crea con un gasto del mes pasado)
  await addTx(page, { category: "Salud", amount: 20, date: prevMonth, description: "farmacia mes pasado" });

  const setBudget = async (name, amount) => {
    await page.goto(`${BASE}/categorias`, { waitUntil: "domcontentloaded" });
    const r = catRow(page, name);
    await r.getByRole("button", { name: /Poner presupuesto|Cambiar/ }).first().click();
    const id = (await D.q(`select id from "Category" where "userId"=$1 and name=$2 and type='EXPENSE'`, [userId, name]))[0].id;
    await page.locator(`#budget-${id}`).fill(String(amount));
    await page.locator("form", { has: page.locator(`#budget-${id}`) }).getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1500);
    return id;
  };
  await pre.check("Crear presupuesto de Comida (100) y ver el progreso 80 de 100", async () => {
    const id = await setBudget("Comida", 100);
    const b = await D.q(`select amount::text a from "Budget" where "categoryId"=$1`, [id]);
    expect(b[0]?.a === "100.00", `presupuesto en BD ${b[0]?.a}`);
    const txt = norm(await page.locator("main").innerText());
    expect(txt.includes("$80.00 de $100.00"), "no muestra «$80.00 de $100.00 este mes» (el gasto del mes pasado no debe contar)");
    await healthCheck(page, pre, vp, "categorías con presupuesto");
  }, { page, vp });
  await pre.check("Aviso «casi llegas» en el dashboard (80 %)", async () => {
    await page.goto(`${BASE}/dashboard`);
    await page.getByText(/Casi llegas al presupuesto en Comida/).waitFor({ timeout: 5000 });
  }, { page, vp, severidad: "Menor" });
  await pre.check("Pasarse del límite: aviso «te pasaste» en el dashboard", async () => {
    await addTx(page, { category: "Comida", amount: 30, description: "comida extra" });
    await page.goto(`${BASE}/dashboard`);
    await page.getByText(/Te pasaste del presupuesto en Comida/).waitFor({ timeout: 5000 });
  }, { page, vp });
  await pre.check("Categoría sin gasto este mes (Salud, presupuesto 50) muestra $0.00 de $50.00", async () => {
    await setBudget("Salud", 50);
    const txt = norm(await page.locator("main").innerText());
    expect(txt.includes("$0.00 de $50.00"), "no muestra «$0.00 de $50.00»");
  }, { page, vp });
  await pre.check("Presupuesto total del mes (tope 100) con gasto 120: aviso del tope", async () => {
    await page.goto(`${BASE}/categorias`);
    await page.getByRole("button", { name: /\+ Poner tope|^Cambiar$/ }).first().click();
    await page.locator("#total-budget").fill("100");
    await page.locator("form", { has: page.locator("#total-budget") }).getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1500);
    await page.goto(`${BASE}/dashboard`);
    await page.getByText(/Te pasaste de tu tope del mes por/).waitFor({ timeout: 5000 });
    const t = norm(await page.getByText(/Te pasaste de tu tope del mes por/).innerText());
    expect(t.includes("$20.00"), `dice «${t}»`);
  }, { page, vp });
  await pre.check("Presupuesto negativo o con letras se rechaza", async () => {
    await page.goto(`${BASE}/categorias`);
    const r = catRow(page, "Transporte");
    await r.getByRole("button", { name: /Poner presupuesto/ }).click();
    const id = (await D.q(`select id from "Category" where "userId"=$1 and name='Transporte'`, [userId]))[0].id;
    await page.locator(`#budget-${id}`).evaluate((e) => { e.removeAttribute("pattern"); e.form.setAttribute("novalidate", ""); });
    await page.locator(`#budget-${id}`).fill("-40");
    await page.locator("form", { has: page.locator(`#budget-${id}`) }).getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1500);
    const b = await D.q(`select amount::text a from "Budget" where "categoryId"=$1`, [id]);
    expect(!b.length || Number(b[0].a) >= 0, `se guardó ${b[0]?.a}`);
  }, { page, vp });

  // ── 12. Metas ───────────────────────────────────────────────────────────
  const createGoal = async (name, target, deadline) => {
    await page.goto(`${BASE}/metas`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /\+ Nueva meta|Crear mi primera meta|Crear una meta/ }).first().click();
    await page.locator("#goal-name").fill(name);
    await page.locator("#goal-target").fill(String(target));
    if (deadline) await page.locator("#goal-deadline").fill(deadline);
    await page.getByRole("button", { name: "Crear meta" }).click();
    await page.waitForTimeout(1500);
  };
  const G = async (name) => (await D.q(`select id, "targetAmount"::text t, "currentAmount"::text c from "Goal" where "userId"=$1 and name=$2`, [userId, name]))[0];
  const move = async (name, mode, amount) => {
    const card = goalCard(page, name);
    await card.getByRole("button", { name: mode === "contribute" ? "+ Agregar fondos" : "− Retirar fondos" }).click();
    const g = await G(name);
    await page.locator(`#${mode}-${g.id}`).fill(String(amount));
    await page.locator("form", { has: page.locator(`#${mode}-${g.id}`) }).getByRole("button", { name: mode === "contribute" ? "Agregar" : "Retirar" }).click();
    await page.waitForTimeout(1500);
  };
  await met.check("Crear meta «Viaje» de 1000", async () => {
    await page.goto(`${BASE}/metas`);
    await healthCheck(page, met, vp, "metas vacía");
    await createGoal("Viaje E2E", 1000, `${Y + 1}-06-30`);
    const g = await G("Viaje E2E");
    expect(g && g.t === "1000.00", "no se creó");
  }, { page, vp });
  await met.check("Aportar 250", async () => {
    await move("Viaje E2E", "contribute", 250);
    expect((await G("Viaje E2E")).c === "250.00", "no sumó");
  }, { page, vp });
  await met.check("Retirar 50", async () => {
    await move("Viaje E2E", "withdraw", 50);
    expect((await G("Viaje E2E")).c === "200.00", "no restó");
  }, { page, vp });
  await met.check("Retirar más de lo ahorrado (500 de 200) se rechaza", async () => {
    await move("Viaje E2E", "withdraw", 500);
    expect((await G("Viaje E2E")).c === "200.00", "quedó en negativo o cambió");
    const txt = await page.locator("main").innerText();
    expect(/no puedes|más de lo|solo tienes|insuficiente|mayor/i.test(txt), "no hay mensaje");
    // Tras el rechazo el formulario sigue abierto (con el error): se cierra para la prueba siguiente.
    // (Con el formulario abierto la tarjeta no muestra «Editar meta», así que se busca por el formulario.)
    const g = await G("Viaje E2E");
    await page.locator("form", { has: page.locator(`#withdraw-${g.id}`) }).getByRole("button", { name: "Cancelar" }).click();
  }, { page, vp });
  await met.check("Pasarse de la meta (aportar 900 → 1100 de 1000) y completarla", async () => {
    await move("Viaje E2E", "contribute", 900);
    const g = await G("Viaje E2E");
    const txt = norm(await goalCard(page, "Viaje E2E").innerText());
    await healthCheck(page, met, vp, "meta completada");
    return `ahorrado ${g.c}; la tarjeta dice «${txt.slice(0, 140)}»`;
  }, { page, vp, severidad: "Menor" });
  await met.check("Meta con fecha pasada", async () => {
    await createGoal("Pasada E2E", 300, "2025-01-01");
    const g = await G("Pasada E2E");
    if (!g) {
      const txt = await page.locator("main").innerText();
      return `rechazada: ${/fecha|futur|pasad/i.test(txt) ? "con mensaje" : "sin mensaje claro"}`;
    }
    const txt = norm(await goalCard(page, "Pasada E2E").innerText());
    return `se crea; la tarjeta dice «${txt.slice(0, 140)}»`;
  }, { page, vp, severidad: "Menor" });
  await met.check("Doble clic en «Crear meta» crea una sola", async () => {
    await page.goto(`${BASE}/metas`);
    await page.getByRole("button", { name: /\+ Nueva meta/ }).first().click();
    await page.locator("#goal-name").fill("Doble E2E");
    await page.locator("#goal-target").fill("10");
    await page.getByRole("button", { name: "Crear meta" }).dblclick();
    await page.waitForTimeout(2000);
    const n = (await D.q(`select count(*)::int n from "Goal" where "userId"=$1 and name='Doble E2E'`, [userId]))[0].n;
    expect(n === 1, `se crearon ${n}`);
  }, { page, vp });
  await met.check("Editar y eliminar meta", async () => {
    await page.goto(`${BASE}/metas`);
    const g = await G("Doble E2E");
    await goalCard(page, "Doble E2E").getByRole("button", { name: "Editar meta" }).click();
    await page.locator(`#edit-goal-target-${g.id}`).fill("20");
    await page.locator("form", { has: page.locator(`#edit-goal-target-${g.id}`) }).locator('button[type="submit"]').click();
    await page.waitForTimeout(1500);
    expect((await G("Doble E2E")).t === "20.00", "no se editó");
    await goalCard(page, "Doble E2E").getByRole("button", { name: "Eliminar meta" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
    await page.waitForTimeout(1500);
    expect(!(await G("Doble E2E")), "no se borró");
  }, { page, vp });

  // ── D. Concurrencia: dos pestañas retiran a la vez ──────────────────────
  if (vp === "escritorio") {
    await con.check("Dos pestañas retiran 150 a la vez de una meta con 200: no queda en negativo", async () => {
      await createGoal("Carrera E2E", 1000);
      await move("Carrera E2E", "contribute", 200);
      const g = await G("Carrera E2E");
      const pages = [await ctx.newPage(), await ctx.newPage()];
      for (const p of pages) {
        await p.goto(`${BASE}/metas`);
        await goalCard(p, "Carrera E2E").getByRole("button", { name: "− Retirar fondos" }).click();
        await p.locator(`#withdraw-${g.id}`).fill("150");
      }
      await Promise.all(pages.map((p) => p.locator("form", { has: p.locator(`#withdraw-${g.id}`) }).getByRole("button", { name: "Retirar" }).click()));
      await page.waitForTimeout(2500);
      for (const p of pages) await p.close();
      const c = (await G("Carrera E2E")).c;
      expect(Number(c) >= 0, `la meta quedó en ${c} (se aceptaron los dos retiros)`);
      return `quedó en ${c}`;
    }, { page, vp, severidad: "Importante" });

    await con.check("Dos pestañas editan el mismo movimiento: gana el último sin aviso", async () => {
      await addTx(page, { category: "Comida", amount: 5, description: "carrera edicion" });
      const t = (await D.q(`select id from "Transaction" where "userId"=$1 and description='carrera edicion'`, [userId]))[0];
      const [a, b] = [await ctx.newPage(), await ctx.newPage()];
      for (const [p, v] of [[a, "11"], [b, "22"]]) {
        await p.goto(`${BASE}/dashboard?vista=gasto`);
        await p.locator("li", { hasText: "carrera edicion" }).first().getByRole("button", { name: "Editar" }).click();
        await p.locator(`#edit-amount-${t.id}`).fill(v);
      }
      await a.getByRole("button", { name: "Guardar", exact: true }).click();
      await a.waitForTimeout(1500);
      await b.getByRole("button", { name: "Guardar", exact: true }).click();
      await b.waitForTimeout(1500);
      const v = (await D.q(`select amount::text a from "Transaction" where id=$1`, [t.id]))[0].a;
      const warned = /otro|cambió|actualiz/i.test(await b.locator("body").innerText());
      await a.close();
      await b.close();
      return `valor final ${v}; ${warned ? "avisa" : "sin aviso de conflicto"}`;
    }, { page, vp, severidad: "Menor" });
  }

  // ── 13. Recordatorios ───────────────────────────────────────────────────
  const R = async (title) => (await D.q(`select id, status, to_char("dueDate",'YYYY-MM-DD') d, "isRecurring" r from "Reminder" where "userId"=$1 and title=$2`, [userId, title]))[0];
  const createReminder = async (title, due, recurring) => {
    await page.goto(`${BASE}/recordatorios`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /\+ Nuevo recordatorio|Crear mi primer/ }).first().click();
    await page.locator("#reminder-title").fill(title);
    await page.locator("#reminder-dueDate").fill(due);
    await page.locator("#reminder-description").fill("desc " + title);
    if (recurring) {
      await page.locator('form input[name="isRecurring"]').first().check();
      await page.locator("#reminder-recurrenceFrequency").selectOption("MONTHLY");
    }
    await page.getByRole("button", { name: "Crear recordatorio" }).click();
    await page.waitForTimeout(1500);
  };
  const remRow = (title) => page.locator("li, div", { has: page.getByRole("button", { name: "Eliminar" }) }).filter({ hasText: title }).last();
  await rem.check("Crear recordatorio (luz, en 10 días)", async () => {
    await page.goto(`${BASE}/recordatorios`);
    await healthCheck(page, rem, vp, "recordatorios");
    const d = new Date(Date.UTC(Y, M - 1, Number(today.slice(8)) + 10)).toISOString().slice(0, 10);
    await createReminder("Luz E2E", d);
    const r = await R("Luz E2E");
    expect(r && r.d === d && r.status === "PENDING", `quedó ${JSON.stringify(r)}`);
  }, { page, vp });
  await rem.check("Recordatorio vencido (fecha pasada) se marca como vencido", async () => {
    await createReminder("Agua E2E", "2026-01-10");
    const txt = norm(await remRow("Agua E2E").innerText());
    expect(/vencid|atrasad|venció/i.test(txt), `la fila dice «${txt.slice(0, 140)}»`);
  }, { page, vp });
  await rem.check("Editar recordatorio", async () => {
    const r = await R("Luz E2E");
    await remRow("Luz E2E").getByRole("button", { name: "Editar" }).click();
    await page.locator(`#reminder-title-${r.id}`).fill("Luz editada E2E");
    await page.locator("form", { has: page.locator(`#reminder-title-${r.id}`) }).locator('button[type="submit"]').click();
    await page.waitForTimeout(1500);
    expect(await R("Luz editada E2E"), "no se editó");
  }, { page, vp });
  await rem.check("Marcar como pagado (no recurrente)", async () => {
    await remRow("Luz editada E2E").getByRole("button", { name: "Marcar como pagado" }).click();
    await page.waitForTimeout(1500);
    const r = await R("Luz editada E2E");
    expect(r.status === "PAID", `estado ${r.status}`);
  }, { page, vp });
  await rem.check("Marcar pagado un recurrente mensual pasa al mes siguiente", async () => {
    await createReminder("Internet E2E", "2026-12-05", true);
    const before = await R("Internet E2E");
    await remRow("Internet E2E").getByRole("button", { name: "Marcar como pagado" }).click();
    await page.waitForTimeout(1500);
    const r = await R("Internet E2E");
    return `antes ${before?.d} ${before?.status} → después ${r?.d} ${r?.status}`;
  }, { page, vp, severidad: "Menor" });
  await rem.check("Eliminar recordatorio", async () => {
    await page.goto(`${BASE}/recordatorios`);
    await remRow("Agua E2E").getByRole("button", { name: "Eliminar" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
    await page.waitForTimeout(1500);
    expect(!(await R("Agua E2E")), "no se borró");
  }, { page, vp });
  await rem.check("Título vacío se rechaza", async () => {
    await page.goto(`${BASE}/recordatorios`);
    await page.getByRole("button", { name: /\+ Nuevo recordatorio/ }).first().click();
    await page.evaluate(() => document.querySelectorAll("[required]").forEach((e) => e.removeAttribute("required")));
    await page.locator("#reminder-dueDate").fill("2027-01-01");
    const n0 = (await D.q(`select count(*)::int n from "Reminder" where "userId"=$1`, [userId]))[0].n;
    await page.getByRole("button", { name: "Crear recordatorio" }).click();
    await page.waitForTimeout(1500);
    const n1 = (await D.q(`select count(*)::int n from "Reminder" where "userId"=$1`, [userId]))[0].n;
    expect(n0 === n1, "se creó sin título");
  }, { page, vp, severidad: "Menor" });

  await deleteAccountViaUI(page, email);
  await ctx.close();
}
for (const s of [pre, met, rem, con]) s.save();
await D.end();
await browser.close();
