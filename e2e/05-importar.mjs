// 8. Importar CSV (+ reglas al importar)
import fs from "node:fs";
import path from "node:path";
import { BASE, OUT, Suite, db, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail, txForm } from "./lib.mjs";

const imp = new Suite("importar");
const browser = await launch();
const D = await db();
const dir = path.join(OUT, "csv");
fs.mkdirSync(dir, { recursive: true });
const file = (name, content) => { const p = path.join(dir, name); fs.writeFileSync(p, content); return p; };

const VALID = file("valido.csv", "Fecha,Descripción,Monto\n2026-12-01,Supermercado Rey,-45.30\n2026-12-02,Pago quincena,1200.00\n2026-12-03,Uber centro,-8.75\n");
const SEMI = file("punto-y-coma.csv", "Fecha;Descripción;Monto\n05/12/2026;Farmacia Arrocha;-12,50\n06/12/2026;Café Durán;-3,25\n");
const BOM = file("bom-acentos.csv", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("Fecha,Descripción,Monto\n2026-12-07,Panadería Ñañú,-4.10\n")]));
const LATIN1 = file("latin1.csv", Buffer.from("Fecha,Descripci\xf3n,Monto\n2026-12-08,Caf\xe9 econ\xf3mico,-2.00\n", "latin1"));
const BAD = file("malformado.csv", "Fecha,Descripción,Monto\n2026-13-45,Fecha imposible,-10\n31/02/2026,Febrero 31,-10\n2026-12-09,Monto raro,abc\n2026-12-10,Bien,-5\n");
const ONECOL = file("una-columna.csv", "solo\nuna\ncolumna\n");
const DUPS = file("repetidos.csv", "Fecha,Descripción,Monto\n2026-12-11,Cine,-9\n2026-12-11,Cine,-9\n");
const big = ["Fecha,Descripción,Monto"];
for (let i = 0; i < 1500; i++) big.push(`2026-11-${String((i % 28) + 1).padStart(2, "0")},Fila ${i},-${(i % 90) + 1}.00`);
const BIG = file("enorme-1500.csv", big.join("\n"));
const NOTCSV = path.join(OUT, "enorme.jpg");

async function load(page, p) {
  await page.goto(`${BASE}/importar`, { waitUntil: "domcontentloaded" });
  await page.locator("#import-file").setInputFiles(p);
  await page.waitForTimeout(1200);
}
const importBtn = (page) => page.getByRole("button", { name: /^Importar \d+/ });
async function doImport(page) {
  await importBtn(page).click();
  await page.waitForTimeout(2500);
}

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Importar (${vp})`);
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, imp, vp);
  const email = uniqueEmail("imp");
  await register(page, { email });
  const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
  const count = async () => (await D.q(`select count(*)::int n from "Transaction" where "userId"=$1`, [userId]))[0].n;
  const T = async (desc) => (await D.q(`select t.amount::text a, t.type, to_char(t.date,'YYYY-MM-DD') d, c.name cat from "Transaction" t join "Category" c on c.id=t."categoryId" where t."userId"=$1 and t.description=$2`, [userId, desc]))[0];

  await imp.check("Cuenta nueva sin categorías: /importar explica qué hacer", async () => {
    await page.goto(`${BASE}/importar`);
    await healthCheck(page, imp, vp, "importar vacío");
    return (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 160);
  }, { page, vp, severidad: "Menor" });

  // Categorías y una regla para probar que se aplica al importar
  for (const [vista, cat, desc] of [["gasto", "Comida", "base comida"], ["gasto", "Transporte", "base transporte"], ["ingreso", "Salario", "base salario"]]) {
    await page.goto(`${BASE}/dashboard?vista=${vista}`);
    const f = txForm(page);
    await page.waitForFunction(() => document.querySelector("#date")?.value);
    await f.locator('button[type="button"]').filter({ hasText: new RegExp(`^\\s*${cat}\\s*$`) }).first().click();
    await f.locator("#amount").fill("1");
    await f.locator("#description").fill(desc);
    await f.locator('button[type="submit"]').click();
    await page.waitForTimeout(1500);
  }
  await page.goto(`${BASE}/categorias`);
  await page.getByRole("button", { name: "+ Nueva regla" }).click();
  await page.locator("#rule-keyword").fill("uber");
  await page.locator("#rule-category").selectOption({ label: "Transporte" });
  await page.locator("form", { has: page.locator("#rule-keyword") }).getByRole("button", { name: "Guardar" }).click();
  await page.waitForTimeout(1500);

  await imp.check("CSV válido: vista previa, importa 3, signos y regla aplicada", async () => {
    await load(page, VALID);
    await healthCheck(page, imp, vp, "importar vista previa");
    const before = await count();
    await doImport(page);
    expect((await count()) - before === 3, `importó ${(await count()) - before}`);
    const a = await T("Supermercado Rey"), b = await T("Pago quincena"), c = await T("Uber centro");
    expect(a?.type === "EXPENSE" && a.a === "45.30" && a.d === "2026-12-01", `super: ${JSON.stringify(a)}`);
    expect(b?.type === "INCOME" && b.a === "1200.00", `quincena: ${JSON.stringify(b)}`);
    expect(c?.cat === "Transporte", `la regla «uber» no se aplicó: ${JSON.stringify(c)}`);
    await page.getByText(/Listo: importamos 3/).waitFor({ timeout: 3000 });
  }, { page, vp });

  await imp.check("Reimportar el mismo archivo: marca posibles repetidos y no duplica por defecto", async () => {
    await load(page, VALID);
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const m = txt.match(/(\d+) posibles repetidos/);
    const btn = await importBtn(page).innerText().catch(() => "sin botón");
    expect(m && Number(m[1]) === 3, `«${m?.[0] ?? "sin conteo de repetidos"}»`);
    expect(/Importar 0/.test(btn) || !(await importBtn(page).isEnabled().catch(() => false)), `el botón dice «${btn}» (vienen marcados para importar otra vez)`);
  }, { page, vp });

  await imp.check("Separador ; con fechas DD/MM/AAAA y decimales con coma", async () => {
    await load(page, SEMI);
    const fmt = page.locator("#map-format");
    const opts = await fmt.locator("option").allInnerTexts();
    const ddmm = opts.find((o) => /DD\/MM|día\/mes|31\/12/i.test(o));
    if (ddmm) await fmt.selectOption({ label: ddmm });
    await page.waitForTimeout(400);
    const before = await count();
    await doImport(page);
    const a = await T("Farmacia Arrocha");
    expect((await count()) - before === 2 && a?.a === "12.50" && a.d === "2026-12-05", `farmacia: ${JSON.stringify(a)}; formatos: ${opts.join(" | ")}`);
  }, { page, vp });

  await imp.check("UTF-8 con BOM y acentos/ñ", async () => {
    await load(page, BOM);
    await doImport(page);
    expect(await T("Panadería Ñañú"), "no quedó «Panadería Ñañú» bien escrito");
  }, { page, vp });

  await imp.check("Archivo en Windows-1252 (Excel en español)", async () => {
    await load(page, LATIN1);
    await doImport(page);
    expect(await T("Café económico"), "los acentos llegaron rotos");
  }, { page, vp });

  await imp.check("Fechas y montos malformados: se marcan con error y no se importan", async () => {
    await load(page, BAD);
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const m = txt.match(/(\d+) con error/);
    const before = await count();
    await doImport(page).catch(() => {});
    const added = (await count()) - before;
    const feb = await T("Febrero 31");
    const imposible = await T("Fecha imposible");
    expect(!feb && !imposible && !(await T("Monto raro")), `se importó: ${JSON.stringify({ feb, imposible })}`);
    expect(added === 1, `importó ${added} (esperado solo «Bien»)`);
    return m?.[0];
  }, { page, vp });

  await imp.check("Archivo con una sola columna: mensaje claro", async () => {
    await load(page, ONECOL);
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    return txt.slice(txt.indexOf("Archivo CSV"), txt.indexOf("Archivo CSV") + 260);
  }, { page, vp, severidad: "Menor" });

  await imp.check("Filas repetidas dentro del mismo archivo", async () => {
    await load(page, DUPS);
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const m = txt.match(/(\d+) posibles repetidos/);
    return `marca ${m?.[1] ?? "?"} como repetidas; botón «${await importBtn(page).innerText().catch(() => "-")}»`;
  }, { page, vp, severidad: "Menor" });

  await imp.check("Archivo de 1500 filas: avisa del máximo (1000) en vez de fallar", async () => {
    await load(page, BIG);
    const before = await count();
    const btn = await importBtn(page).innerText().catch(() => "sin botón");
    if (await importBtn(page).isEnabled().catch(() => false)) await doImport(page);
    await page.waitForTimeout(2000);
    const added = (await count()) - before;
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    expect(added === 0 || added <= 1000, `importó ${added}`);
    expect(/Máximo 1000|1000/.test(txt) || added > 0, "no explica el límite");
    return `botón «${btn}»; importados ${added}; ${/Máximo 1000/.test(txt) ? "muestra «Máximo 1000»" : "sin mensaje de máximo"}`;
  }, { page, vp });

  await imp.check("Archivo que no es CSV (JPG de 6 MB)", async () => {
    await load(page, NOTCSV);
    await page.waitForTimeout(1500);
    const txt = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const alert = await page.locator('[role="alert"]').allInnerTexts();
    expect(alert.length > 0, `no hay aviso; la página muestra «${txt.slice(0, 200)}»`);
    return alert.join(" | ");
  }, { page, vp, severidad: "Menor" });

  if (vp === "escritorio") {
    await imp.check("Servidor: fecha 2026-02-30 enviada directo a la acción de importar", async () => {
      // Se reutiliza la acción del cliente con datos alterados: se intercepta el envío.
      await load(page, file("srv.csv", "Fecha,Descripción,Monto\n2026-12-20,Fila servidor,-5\n"));
      const cat = (await D.q(`select id from "Category" where "userId"=$1 and name='Comida'`, [userId]))[0].id;
      const before = await count();
      let status = 0;
      await page.route("**/importar", async (route) => {
        const req = route.request();
        if (req.method() !== "POST") return route.continue();
        const body = JSON.stringify([{ rows: [{ date: "2026-02-30", description: "fecha inexistente srv", amount: 5, type: "EXPENSE", categoryId: cat }] }]);
        const resp = await route.fetch({ postData: body });
        status = resp.status();
        await route.fulfill({ response: resp });
      });
      const sel = page.locator('input[type="checkbox"][aria-label^="Importar"]');
      await importBtn(page).click();
      await page.waitForTimeout(2500);
      await page.unroute("**/importar");
      const t = await T("fecha inexistente srv");
      const added = (await count()) - before;
      return `HTTP ${status}; ${t ? `se guardó con fecha ${t.d}` : "no se guardó"} (${added} nuevos)`;
    }, { page, vp, severidad: "Menor" });
  }

  await deleteAccountViaUI(page, email);
  await ctx.close();
}
imp.save();
await D.end();
await browser.close();
