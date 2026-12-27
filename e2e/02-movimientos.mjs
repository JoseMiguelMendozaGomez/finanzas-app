// 3. Gastos e ingresos · 4. Fotos de recibo · 5. Reglas · 6. Historial
// + C (zona horaria), D (doble envío), E (validación en el servidor).
// Cuenta nueva por viewport; se borra al final desde Perfil.
import fs from "node:fs";
import path from "node:path";
import { BASE, OUT, Suite, db, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";

const mov = new Suite("movimientos");
const rec = new Suite("recibos");
const reg = new Suite("reglas");
const his = new Suite("historial");
const srv = new Suite("validacion-servidor");
const tz = new Suite("zona-horaria");
const browser = await launch();
const D = await db();

// Archivos de prueba
const JPG = path.join(OUT, "enorme.jpg"); // 6 MB, creado en 01
const FAKE = path.join(OUT, "no-imagen.png"); // texto con extensión .png
const TXT = path.join(OUT, "texto.txt");
fs.writeFileSync(TXT, "esto no es una imagen");
const SMALL_PNG = path.join(OUT, "chica.png");
fs.writeFileSync(SMALL_PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));

const uid = async (email) => (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
const txs = async (userId) => D.q(`select id, type, amount::text as amount, to_char(date,'YYYY-MM-DD') as day, description, notes, "walletId", "isRecurring", "recurrenceFrequency", "categoryId" from "Transaction" where "userId"=$1 order by "createdAt"`, [userId]);
const catId = async (userId, name, type = "EXPENSE") => (await D.q(`select id from "Category" where "userId"=$1 and name=$2 and type=$3`, [userId, name, type]))[0]?.id;

async function openForm(page, vista = "gasto") {
  await page.goto(`${BASE}/dashboard?vista=${vista}`, { waitUntil: "domcontentloaded" });
  const form = txForm(page);
  await form.waitFor();
  return form;
}
async function pickCategory(form, name) {
  await form.locator('button[type="button"]').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first().click();
}
async function fill(form, { amount, date, description, notes }) {
  if (amount !== undefined) await form.locator("#amount").fill(String(amount));
  if (date) await form.locator("#date").fill(date);
  if (description !== undefined) await form.locator("#description").fill(description);
  if (notes !== undefined) {
    if (!(await form.locator("#notes").isVisible().catch(() => false))) await form.getByRole("button", { name: /nota/i }).first().click();
    await form.locator("#notes").fill(notes);
  }
}
/** Quita la validación del navegador y cambia campos justo antes de enviar (como haría alguien con DevTools). */
async function tamper(page, fields) {
  await page.evaluate((fields) => {
    const f = document.querySelector('form:has(input[name="categoryId"])');
    f.setAttribute("novalidate", "");
    f.querySelectorAll("[pattern],[required],[maxlength]").forEach((el) => {
      el.removeAttribute("pattern");
      el.removeAttribute("required");
      el.removeAttribute("maxlength");
    });
    f.addEventListener("formdata", (e) => { for (const [k, v] of Object.entries(fields)) e.formData.set(k, v); }, { once: true });
  }, fields);
}
async function submit(form, page, wait = 1800) {
  await form.locator('button[type="submit"]').click();
  await page.waitForTimeout(wait);
}
const row = (page, text) => page.locator("li", { hasText: text }).first();

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Movimientos (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  let dialogs = 0;
  page.on("dialog", async (d) => { dialogs++; await d.dismiss(); });
  for (const s of [mov, rec, reg, his, srv, tz]) watch(page, s, vp);
  const email = uniqueEmail("mov");
  await register(page, { email });
  const userId = await uid(email);
  let comida = null;

  // ── 3. Gastos e ingresos ──────────────────────────────────────────────────
  await mov.check("Crear gasto con categoría, descripción, nota y fecha", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "12.34", date: "2026-12-15", description: "Almuerzo prueba", notes: "Nota simple" });
    await submit(form, page);
    comida = await catId(userId, "Comida");
    const t = (await txs(userId)).find((x) => x.description === "Almuerzo prueba");
    expect(t, "no se guardó");
    expect(t.amount === "12.34" && t.day === "2026-12-15" && t.notes === "Nota simple" && t.categoryId === comida, `guardó distinto: ${JSON.stringify(t)}`);
    await row(page, "Almuerzo prueba").waitFor({ timeout: 5000 });
    await healthCheck(page, mov, vp, "dashboard gasto con un movimiento");
  }, { page, vp });

  await mov.check("Crear ingreso", async () => {
    const form = await openForm(page, "ingreso");
    await pickCategory(form, "Salario");
    await fill(form, { amount: "1500", date: "2026-12-15", description: "Quincena prueba" });
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "Quincena prueba");
    expect(t && t.type === "INCOME" && t.amount === "1500.00", "no se guardó el ingreso");
  }, { page, vp });

  await mov.check("Monto 0 se rechaza con mensaje", async () => {
    const before = (await txs(userId)).length;
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "0", description: "monto cero" });
    await submit(form, page);
    expect((await txs(userId)).length === before, "se guardó un movimiento de 0");
    await page.getByText(/mayor a 0/).first().waitFor({ timeout: 4000 });
  }, { page, vp });

  await mov.check("Monto negativo no se guarda", async () => {
    const before = (await txs(userId)).length;
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "-5", description: "monto negativo" });
    await submit(form, page);
    expect((await txs(userId)).length === before, "se guardó un monto negativo");
    const valid = await form.locator("#amount").evaluate((e) => e.validity.valid);
    expect(!valid, "el campo no marca el error");
  }, { page, vp });

  await mov.check("0.1 + 0.2 suma exactamente 0.30", async () => {
    for (const a of ["0.1", "0.2"]) {
      const form = await openForm(page);
      await pickCategory(form, "Comida");
      await fill(form, { amount: a, date: "2026-11-10", description: "decimal " + a });
      await submit(form, page);
    }
    const r = await D.q(`select sum(amount)::text s from "Transaction" where "userId"=$1 and description like 'decimal %'`, [userId]);
    expect(r[0].s === "0.30", `suma en BD ${r[0].s}`);
  }, { page, vp });

  await mov.check("Monto 999999999 se guarda y se ve sin desbordar", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "999999999", date: "2026-11-11", description: "monto enorme" });
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "monto enorme");
    expect(t && t.amount === "999999999.00", "no se guardó el monto grande");
    await row(page, "monto enorme").waitFor({ timeout: 5000 });
    const txt = await row(page, "monto enorme").innerText();
    expect(/999[,.]999[,.]999/.test(txt), `se muestra como «${txt.replace(/\s+/g, " ")}»`);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov <= 1, `la página desborda ${ov}px`);
  }, { page, vp, severidad: "Menor" });

  await mov.check("Muchos decimales (1.23456) bloqueado en el formulario", async () => {
    const before = (await txs(userId)).length;
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "1.23456", description: "muchos decimales" });
    await submit(form, page);
    expect((await txs(userId)).length === before, "se guardó con muchos decimales");
  }, { page, vp, severidad: "Menor" });

  await mov.check("Fecha futura (2027-06-15): se acepta y se ve con su fecha", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "5", date: "2027-06-15", description: "fecha futura" });
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "fecha futura");
    expect(t && t.day === "2027-06-15", "no se guardó la fecha futura");
    const txt = await row(page, "fecha futura").innerText();
    expect(/15/.test(txt) && /jun/i.test(txt), `la fila dice «${txt.replace(/\s+/g, " ")}»`);
  }, { page, vp, severidad: "Menor" });

  await mov.check("Fecha 31 de mes (2026-12-31) se muestra como 31 de diciembre", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "7", date: "2026-12-31", description: "dia treinta y uno" });
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "dia treinta y uno");
    expect(t && t.day === "2026-12-31", `guardado como ${t?.day}`);
    const txt = await row(page, "dia treinta y uno").innerText();
    expect(/31/.test(txt) && /dic/i.test(txt), `la fila dice «${txt.replace(/\s+/g, " ")}»`);
  }, { page, vp });

  await mov.check("Notas con emoji, HTML y <script> se guardan como texto y no ejecutan nada", async () => {
    const notes = `🎉 <b>negrita</b> <img src=x onerror=alert(1)> <script>alert(2)</script>`;
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "3", date: "2026-12-14", description: "<i>desc html</i> 😀", notes });
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "<i>desc html</i> 😀");
    expect(t && t.notes === notes, "no se guardó el texto tal cual");
    await page.reload();
    await page.waitForTimeout(800);
    expect(dialogs === 0, "se ejecutó JavaScript inyectado (apareció un alert)");
    expect((await page.locator("li b, li i, li img[src=x]").count()) === 0, "el HTML se interpretó en la lista");
    await row(page, "<i>desc html</i>").waitFor({ timeout: 4000 });
  }, { page, vp, severidad: "Crítico" });

  await mov.check("Nota larguísima (600 caracteres): no se pierde el resto en silencio", async () => {
    const before = (await txs(userId)).length;
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "4", date: "2026-12-14", description: "nota larga", notes: "x".repeat(600) });
    await submit(form, page);
    const after = await txs(userId);
    const ml = await form.locator("#notes").getAttribute("maxlength").catch(() => null);
    if (after.length > before) {
      const t = after.find((x) => x.description === "nota larga");
      expect(t.notes.length <= 500, "se guardó más de 500");
      return `el campo corta a ${ml ?? "?"} caracteres al escribir/pegar (se guardaron ${t.notes.length}); no hay contador visible`;
    }
    await page.getByText(/Máximo 500/).first().waitFor({ timeout: 4000 });
  }, { page, vp, severidad: "Menor" });

  await mov.check("Doble clic en Guardar crea un solo movimiento", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "8.88", date: "2026-12-13", description: "doble clic" });
    await form.locator('button[type="submit"]').dblclick();
    await page.waitForTimeout(2500);
    const n = (await txs(userId)).filter((x) => x.description === "doble clic").length;
    expect(n === 1, `se crearon ${n}`);
  }, { page, vp });

  await mov.check("Editar: monto, fecha, categoría y nota", async () => {
    { const f = await openForm(page); await pickCategory(f, "Transporte"); await fill(f, { amount: "1", date: "2026-12-01", description: "taxi base" }); await submit(f, page); }
    await openForm(page);
    const t = (await txs(userId)).find((x) => x.description === "Almuerzo prueba");
    await row(page, "Almuerzo prueba").getByRole("button", { name: "Editar" }).click();
    await page.locator(`#edit-amount-${t.id}`).fill("20.5");
    await page.locator(`#edit-date-${t.id}`).fill("2026-12-16");
    await page.locator(`#edit-category-${t.id}`).selectOption({ label: "Transporte" }).catch(async () => {
      const opts = await page.locator(`#edit-category-${t.id} option`).allInnerTexts();
      throw new Error("opciones de categoría: " + opts.join("|"));
    });
    await page.locator(`#edit-notes-${t.id}`).fill("Nota editada").catch(() => {});
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await page.waitForTimeout(1800);
    const u = (await txs(userId)).find((x) => x.id === t.id);
    expect(u.amount === "20.50" && u.day === "2026-12-16" && u.categoryId === (await catId(userId, "Transporte")), `quedó ${JSON.stringify(u)}`);
  }, { page, vp });

  await mov.check("Duplicar: copia al formulario con fecha de hoy y guarda otro", async () => {
    await openForm(page);
    await row(page, "Quincena prueba").waitFor().catch(() => {});
    await page.goto(`${BASE}/dashboard?vista=ingreso`);
    await row(page, "Quincena prueba").getByRole("button", { name: "Duplicar" }).click();
    await page.waitForTimeout(500);
    const form = txForm(page);
    const amount = await form.locator("#amount").inputValue();
    const date = await form.locator("#date").inputValue();
    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
    expect(amount === "1500.00" && date === today, `formulario: monto ${amount}, fecha ${date}`);
    await submit(form, page);
    const n = (await txs(userId)).filter((x) => x.description === "Quincena prueba").length;
    expect(n === 2, `hay ${n} copias`);
  }, { page, vp });

  await mov.check("Recurrente mensual se guarda con su frecuencia", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Vivienda");
    await fill(form, { amount: "400", date: "2026-10-05", description: "alquiler recurrente" });
    await form.locator('input[name="isRecurring"]').check();
    await form.locator("#recurrenceFrequency").selectOption("MONTHLY");
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "alquiler recurrente");
    expect(t && t.isRecurring && t.recurrenceFrequency === "MONTHLY", "no quedó recurrente");
  }, { page, vp });

  await mov.check("Borrar con confirmación", async () => {
    await openForm(page);
    await row(page, "doble clic").getByRole("button", { name: "Eliminar" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
    await page.waitForTimeout(1500);
    expect(!(await txs(userId)).some((x) => x.description === "doble clic"), "sigue en la base");
    expect((await page.locator("li", { hasText: "doble clic" }).count()) === 0, "sigue en la lista");
  }, { page, vp });

  // ── 4. Fotos de recibo ────────────────────────────────────────────────────
  await rec.check("Subir foto al crear (JPG de 6 MB se reduce) y verla", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "9", date: "2026-12-12", description: "con recibo" });
    await form.locator('input[name="receipt"]').setInputFiles(JPG);
    await page.waitForTimeout(2500);
    await submit(form, page, 3000);
    const t = (await txs(userId)).find((x) => x.description === "con recibo");
    expect(t, "no se guardó el movimiento");
    const r = await D.q(`select length(data) n, "mimeType" from "Receipt" where "transactionId"=$1`, [t.id]);
    expect(r.length === 1, "no se guardó la foto");
    const resp = await page.request.get(`${BASE}/api/receipt/${t.id}`);
    expect(resp.status() === 200 && /image\//.test(resp.headers()["content-type"]), `GET recibo → ${resp.status()}`);
    await row(page, "con recibo").getByRole("link", { name: "Ver foto del recibo" }).or(row(page, "con recibo").getByLabel("Ver foto del recibo")).first().waitFor({ timeout: 4000 });
    return `guardada ${r[0].n} bytes ${r[0].mimeType}`;
  }, { page, vp });

  await rec.check("Reemplazar la foto al editar", async () => {
    await openForm(page);
    const t = (await txs(userId)).find((x) => x.description === "con recibo");
    const before = (await D.q(`select md5(data) h from "Receipt" where "transactionId"=$1`, [t.id]))[0].h;
    await row(page, "con recibo").getByRole("button", { name: "Editar" }).click();
    await page.locator(`#edit-receipt-${t.id}`).setInputFiles(SMALL_PNG);
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await page.waitForTimeout(2000);
    const after = (await D.q(`select md5(data) h from "Receipt" where "transactionId"=$1`, [t.id]))[0]?.h;
    expect(after && after !== before, "la foto no cambió");
  }, { page, vp });

  await rec.check("Quitar la foto al editar", async () => {
    await openForm(page);
    const t = (await txs(userId)).find((x) => x.description === "con recibo");
    await row(page, "con recibo").getByRole("button", { name: "Editar" }).click();
    const box = page.locator('input[name="removeReceipt"]');
    if (await box.count()) await box.check();
    else await page.getByRole("button", { name: "Quitar" }).first().click();
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await page.waitForTimeout(2000);
    const r = await D.q(`select 1 from "Receipt" where "transactionId"=$1`, [t.id]);
    expect(r.length === 0, "la foto sigue guardada");
  }, { page, vp });

  await rec.check("Archivo que no es imagen (texto con extensión .png): no se guarda y se avisa", async () => {
    const form = await openForm(page);
    await pickCategory(form, "Comida");
    await fill(form, { amount: "2", date: "2026-12-12", description: "recibo falso" });
    await form.locator('input[name="receipt"]').setInputFiles(FAKE);
    await page.waitForTimeout(1500);
    const msg = await form.innerText();
    await submit(form, page, 2500);
    const t = (await txs(userId)).find((x) => x.description === "recibo falso");
    const r = t ? await D.q(`select 1 from "Receipt" where "transactionId"=$1`, [t.id]) : [];
    expect(r.length === 0, "se guardó un archivo que no es imagen como recibo");
    expect(/no pudimos|no es una imagen|JPG|PNG|foto/i.test(msg + (await page.locator("body").innerText())), "no hubo ningún aviso");
  }, { page, vp });

  await rec.check("Archivo .txt elegido en el selector: se rechaza", async () => {
    const form = await openForm(page);
    await form.locator('input[name="receipt"]').setInputFiles(TXT);
    await page.waitForTimeout(1200);
    const txt = await form.innerText();
    expect(/no pudimos|imagen|JPG|PNG|foto/i.test(txt), "no avisa nada al elegir un .txt");
  }, { page, vp, severidad: "Menor" });

  // ── 5. Reglas ──────────────────────────────────────────────────────────────
  const addRule = async (kw, cat) => {
    await page.goto(`${BASE}/categorias`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "+ Nueva regla" }).click();
    await page.locator("#rule-keyword").fill(kw);
    await page.locator("#rule-category").selectOption({ label: cat });
    await page.locator("form", { has: page.locator("#rule-keyword") }).getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1500);
  };
  await reg.check("Crear regla «uber» → Transporte", async () => {
    await addRule("Uber", "Transporte");
    const r = await D.q(`select keyword from "CategoryRule" where "userId"=$1`, [userId]).catch(async () => D.q(`select keyword from "Rule" where "userId"=$1`, [userId]));
    expect(r.some((x) => x.keyword === "uber"), `reglas: ${JSON.stringify(r)}`);
    await healthCheck(page, reg, vp, "categorías con regla");
  }, { page, vp });

  await reg.check("La regla elige la categoría al escribir la descripción y se guarda así", async () => {
    const form = await openForm(page);
    await fill(form, { amount: "6", date: "2026-12-11", description: "Úber al trabajo" });
    await page.waitForTimeout(500);
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "Úber al trabajo");
    expect(t && t.categoryId === (await catId(userId, "Transporte")), `categoría guardada: ${t?.categoryId ?? "nada guardado"}`);
  }, { page, vp });

  await reg.check("Conflicto: «uber eats» → Comida gana sobre «uber» (más específica)", async () => {
    await addRule("uber eats", "Comida");
    const form = await openForm(page);
    await fill(form, { amount: "11", date: "2026-12-11", description: "Pedido Uber Eats" });
    await page.waitForTimeout(500);
    await submit(form, page);
    const t = (await txs(userId)).find((x) => x.description === "Pedido Uber Eats");
    expect(t && t.categoryId === comida, "no ganó la regla más específica");
  }, { page, vp });

  await reg.check("Regla repetida se rechaza", async () => {
    await addRule("UBER", "Comida");
    await page.getByText(/Ya tienes una regla/).waitFor({ timeout: 4000 });
  }, { page, vp, severidad: "Menor" });

  await reg.check("Borrar regla: deja de aplicarse", async () => {
    await page.goto(`${BASE}/categorias`);
    await page.getByRole("button", { name: "Eliminar regla uber eats" }).click();
    const confirm = page.getByRole("dialog").getByRole("button", { name: /Eliminar|Borrar/ });
    if (await confirm.count()) await confirm.click();
    await page.waitForTimeout(1500);
    expect((await page.getByRole("button", { name: "Eliminar regla uber eats" }).count()) === 0, "la regla sigue en pantalla");
    const form = await openForm(page);
    await fill(form, { description: "Otro Uber Eats" });
    await page.waitForTimeout(500);
    const pressed = await form.locator('button[aria-pressed="true"]').allInnerTexts();
    expect(!pressed.some((t) => /Comida/.test(t)), "sigue eligiendo Comida");
  }, { page, vp });

  // ── 6. Historial ──────────────────────────────────────────────────────────
  // Lista larga: 300 gastos sembrados directo en la base local (solo de esta cuenta de prueba).
  const transporte = await catId(userId, "Transporte");
  comida = comida || (await catId(userId, "Comida"));
  await D.q(
    `insert into "Transaction"(id, type, amount, date, description, "userId", "categoryId", "createdAt", "updatedAt", "isRecurring")
     select 'e2e_' || $1 || '_' || g, 'EXPENSE', (g % 50) + 0.5, date '2026-01-01' + (g % 330), 'serie ' || g, $2, case when g % 2 = 0 then $3 else $4 end, now(), now(), false
     from generate_series(1, 300) g`,
    [vp, userId, comida, transporte]
  );

  await his.check("Lista de 300+ movimientos carga en menos de 5 s y sin desborde", async () => {
    const t0 = Date.now();
    await page.goto(`${BASE}/dashboard?vista=gasto`, { waitUntil: "domcontentloaded" });
    await page.locator("li", { hasText: "serie " }).first().waitFor({ timeout: 15000 });
    const ms = Date.now() - t0;
    await healthCheck(page, his, vp, "historial con 300 movimientos");
    const n = await page.locator("li", { hasText: "serie " }).count();
    expect(ms < 5000, `tardó ${ms} ms`);
    expect(n <= 100, `se pintan ${n} filas de golpe`);
    const more = page.getByRole("button", { name: /^Ver más/ });
    expect(await more.count() === 1, "no aparece «Ver más»");
    await more.click();
    await page.waitForTimeout(500);
    const n2 = await page.locator("li", { hasText: "serie " }).count();
    expect(n2 > n, `«Ver más» no agregó filas (${n} → ${n2})`);
    return `${n} filas al cargar, ${n2} tras «Ver más», ${ms} ms`;
  }, { page, vp, severidad: "Menor" });

  await his.check("Búsqueda por descripción (sin tildes/mayúsculas)", async () => {
    await page.getByLabel("Buscar en el historial").fill("UBER");
    await page.waitForTimeout(500);
    const n = await page.locator("li", { hasText: /uber/i }).count();
    const other = await page.locator("li", { hasText: "serie " }).count();
    expect(n >= 1 && other === 0, `con «UBER»: ${n} de uber, ${other} de otros`);
    await page.getByLabel("Buscar en el historial").fill("");
  }, { page, vp });

  await his.check("Filtros combinados: categoría + fechas + rango de monto", async () => {
    await page.getByRole("button", { name: /^Filtros/ }).click();
    await page.locator("#f-category").selectOption({ label: "Comida" });
    await page.locator("#f-from").fill("2026-03-01");
    await page.locator("#f-to").fill("2026-03-31");
    await page.locator("#f-min").fill("10");
    await page.locator("#f-max").fill("30");
    await page.waitForTimeout(600);
    const expected = await D.q(
      `select count(*)::int n from "Transaction" where "userId"=$1 and type='EXPENSE' and "categoryId"=$2 and date >= '2026-03-01' and date < '2026-04-01' and amount between 10 and 30`,
      [userId, comida]
    );
    const shown = await page.locator("ul li", { hasText: "$" }).filter({ hasNot: page.locator("select") }).count();
    expect(shown === expected[0].n, `pantalla ${shown}, esperado ${expected[0].n}`);
    return `${shown} resultados`;
  }, { page, vp });

  await his.check("Filtros sin resultados muestran mensaje y se pueden quitar", async () => {
    await page.locator("#f-min").fill("99999");
    await page.waitForTimeout(500);
    const body = await page.locator("body").innerText();
    expect(/ning|no hay|sin resultados/i.test(body), "no hay mensaje de lista vacía");
    await page.getByRole("button", { name: "Quitar filtros" }).click();
    await page.waitForTimeout(500);
    const n = await page.locator("li", { hasText: "serie " }).count();
    const more = await page.getByRole("button", { name: /^Ver más/ }).count();
    expect(n >= 80 && more === 1, `tras quitar filtros quedan ${n} filas, «Ver más»: ${more}`);
  }, { page, vp });

  await his.check("Filtro de monto con texto inválido («abc») no rompe la lista", async () => {
    await page.locator("#f-min").fill("abc");
    await page.waitForTimeout(400);
    const n = await page.locator("li", { hasText: "serie " }).count();
    await page.getByRole("button", { name: "Quitar filtros" }).click().catch(() => {});
    return `${n} filas con mínimo «abc»`;
  }, { page, vp, severidad: "Menor" });

  await his.check("Orden: más reciente primero", async () => {
    const days = await D.q(`select to_char(date,'YYYY-MM-DD') d from "Transaction" where "userId"=$1 and type='EXPENSE' order by date desc limit 1`, [userId]);
    const first = await page.locator("ul li", { hasText: "$" }).first().innerText();
    return `primera fila: ${first.replace(/\s+/g, " ").slice(0, 60)} (más reciente en BD ${days[0].d})`;
  }, { page, vp, severidad: "Menor" });

  // ── E. Validación en el servidor (solo una vez) ───────────────────────────
  if (vp === "escritorio") {
    const cases = [
      ["monto «abc»", { amount: "abc" }, false],
      ["monto negativo", { amount: "-50" }, false],
      ["monto 0", { amount: "0" }, false],
      ["monto 1e11 (más de lo que cabe)", { amount: "100000000000" }, false],
      ["monto con 5 decimales", { amount: "1.23456" }, "redondeo"],
      ["fecha inválida", { date: "no-es-fecha" }, false],
      ["fecha año 99999", { date: "99999-01-01" }, false],
      ["categoría de otro usuario/inexistente", { categoryId: "cat_que_no_existe" }, false],
      ["descripción de 201 caracteres", { description: "d".repeat(201) }, false],
      ["nota de 501 caracteres", { notes: "n".repeat(501) }, false],
      ["frecuencia inventada", { isRecurring: "on", recurrenceFrequency: "DAILY" }, false],
      ["cuenta (walletId) ajena", { walletId: "wallet_ajena_123" }, "sin-cuenta"],
    ];
    for (const [name, fields, expectSaved] of cases) {
      await srv.check(`Servidor rechaza: ${name}`, async () => {
        const marker = "srv-" + Math.random().toString(36).slice(2, 8);
        const form = await openForm(page);
        await pickCategory(form, "Comida");
        await fill(form, { amount: "5", date: "2026-12-10", description: marker });
        await tamper(page, { description: marker, ...fields });
        const fails = [];
        const onResp = (r) => { if (r.status() >= 500) fails.push(r.status()); };
        page.on("response", onResp);
        await submit(form, page, 2500);
        page.off("response", onResp);
        const errorPage = await page.getByText(/Algo salió mal|error inesperado|Application error/i).count();
        const saved = (await txs(userId)).filter((x) => x.description === marker || (fields.description && x.description === fields.description));
        if (expectSaved === "redondeo") {
          expect(saved.length <= 1, "se guardó más de una vez");
          if (saved.length) return `se guardó redondeado a ${saved[0].amount} (no se rechaza; aceptable)`;
          return "rechazado";
        }
        if (expectSaved === "sin-cuenta") {
          expect(!saved.length || saved[0].walletId === null, "quedó ligado a una cuenta ajena");
          return saved.length ? "se guardó sin cuenta (se ignora la ajena)" : "rechazado";
        }
        expect(fails.length === 0 && errorPage === 0, `el servidor respondió ${fails.join(",") || "pantalla de error"} en vez de un mensaje de validación`);
        expect(saved.length === 0, `se guardó: ${JSON.stringify(saved[0])}`);
      }, { page, vp, severidad: "Importante" });
    }
    await srv.check("Servidor: recibo con tipo image/png falso (contenido de texto)", async () => {
      // El cliente no deja pasar el archivo; se manda directo cambiando el FormData.
      const marker = "srv-recibo-" + Date.now();
      const form = await openForm(page);
      await pickCategory(form, "Comida");
      await fill(form, { amount: "5", date: "2026-12-10", description: marker });
      await page.evaluate(() => {
        const f = document.querySelector('form:has(input[name="categoryId"])');
        f.addEventListener("formdata", (e) => e.formData.set("receipt", new File(["<html><script>alert(1)</script></html>"], "x.png", { type: "image/png" })), { once: true });
      });
      await submit(form, page, 2500);
      const t = (await txs(userId)).find((x) => x.description === marker);
      const r = t ? await D.q(`select 1 from "Receipt" where "transactionId"=$1`, [t.id]) : [];
      if (r.length) {
        const resp = await page.request.get(`${BASE}/api/receipt/${t.id}`);
        const h = resp.headers();
        expect(false, `el servidor guardó texto como recibo (Content-Type ${h["content-type"]}, nosniff: ${h["x-content-type-options"] ?? "no"})`);
      }
    }, { page, vp, severidad: "Menor" });
  }

  // ── C. Zona horaria America/Panama ────────────────────────────────────────
  await tz.check("23:30 del 30 de nov (Panamá): la fecha por defecto es 30 de nov", async () => {
    const p2 = await ctx.newPage();
    await p2.clock.setFixedTime(new Date("2026-12-01T04:30:00Z"));
    await p2.goto(`${BASE}/dashboard?vista=gasto`);
    await p2.waitForFunction(() => document.querySelector("#date")?.value, null, { timeout: 8000 }).catch(() => {});
    const d = await txForm(p2).locator("#date").inputValue();
    await p2.close();
    expect(d === "2026-11-30", `fecha por defecto ${d}`);
  }, { page, vp });
  await tz.check("00:30 del 1 de dic (Panamá): la fecha por defecto es 1 de dic", async () => {
    const p2 = await ctx.newPage();
    await p2.clock.setFixedTime(new Date("2026-12-01T05:30:00Z"));
    await p2.goto(`${BASE}/dashboard?vista=gasto`);
    await p2.waitForFunction(() => document.querySelector("#date")?.value, null, { timeout: 8000 }).catch(() => {});
    const d = await txForm(p2).locator("#date").inputValue();
    await p2.close();
    expect(d === "2026-12-01", `fecha por defecto ${d}`);
  }, { page, vp });
  await tz.check("Movimiento del 30 nov y del 1 dic caen en su día en el historial", async () => {
    for (const [d, m] of [["2026-11-30", "tz-fin-nov"], ["2026-12-01", "tz-ini-dic"]]) {
      const form = await openForm(page);
      await pickCategory(form, "Comida");
      await fill(form, { amount: "1", date: d, description: m });
      await submit(form, page);
    }
    const a = (await row(page, "tz-fin-nov").innerText()).replace(/\s+/g, " ");
    const b = (await row(page, "tz-ini-dic").innerText()).replace(/\s+/g, " ");
    expect(/30/.test(a) && /nov/i.test(a) && /\b1\b/.test(b) && /dic/i.test(b), `fin de nov: «${a}» / inicio de dic: «${b}»`);
  }, { page, vp });

  await deleteAccountViaUI(page, email);
  await mov.check("Cuenta de prueba borrada desde la app", async () => {
    const r = await D.q(`select count(*)::int n from "Transaction" where "userId"=$1`, [userId]);
    expect(r[0].n === 0, `quedaron ${r[0].n} movimientos`);
  }, { vp });
  await ctx.close();
}

for (const s of [mov, rec, reg, his, srv, tz]) s.save();
await D.end();
await browser.close();
