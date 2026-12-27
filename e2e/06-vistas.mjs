// 14. Dashboard/Resumen/Mapa · 15. Reportes y exportes · 16. Ojo · 17. Temas · 18. PWA · F. Accesibilidad
// + montos enormes desde la interfaz normal y meta sobrepasada.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { BASE, OUT, Suite, db, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail, txForm, slug } from "./lib.mjs";

const vis = new Suite("vistas");
const rep = new Suite("reportes");
const ojo = new Suite("ocultar-montos");
const tem = new Suite("temas");
const pwa = new Suite("pwa");
const acc = new Suite("accesibilidad");
const ext = new Suite("montos-extremos");
const browser = await launch();
const D = await db();
const DL = path.join(OUT, "descargas");
const TEMAS = path.join(OUT, "capturas", "temas");
fs.mkdirSync(DL, { recursive: true });
fs.mkdirSync(TEMAS, { recursive: true });

const PAGES = ["/dashboard", "/dashboard?vista=gasto", "/dashboard?vista=ingreso", "/resumen", "/reportes", "/cuentas", "/categorias", "/metas", "/recordatorios", "/importar", "/perfil", "/comentarios", "/usar-como-app"];
const norm = (s) => s.replace(/\s+/g, " ");

/** Textos con pinta de monto que siguen legibles con el ojo activado. */
async function moneyLeaks(page) {
  return page.evaluate(() => {
    const re = /(\$\s?-?[\d,]+(\.\d{1,2})?)|(\b\d{1,3}(,\d{3})*\.\d{2}\b)/;
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t || !re.test(t)) continue;
      const el = n.parentElement;
      if (!el || el.closest("script,style,noscript,option")) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      let blurred = false;
      for (let e = el; e; e = e.parentElement) {
        const f = getComputedStyle(e).filter;
        if (f && f.includes("blur")) { blurred = true; break; }
      }
      if (!blurred) out.push(t.slice(0, 60));
    }
    // Inputs con montos (valor escrito) no cuentan: son lo que el usuario teclea.
    return [...new Set(out)].slice(0, 8);
  });
}

/** Elementos de texto con contraste bajo (< 3:1) contra su fondo real. */
async function lowContrast(page) {
  return page.evaluate(() => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage && s.backgroundImage !== "none") return null; const c = parse(s.backgroundColor); if (c && c.a > 0.9) return c; } return parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255 }; };
    const out = [];
    for (const el of document.querySelectorAll("p, span, a, button, label, h1, h2, h3, li, td, th, small, dt, dd")) {
      const own = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || Number(s.opacity) < 0.5 || el.closest("[disabled],[aria-hidden=true]") || el.closest(".money") && document.documentElement.classList.contains("hide-money")) continue;
      const fg = parse(s.color), bg = bgOf(el);
      if (!fg || !bg) continue;
      const L1 = lum(fg), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (ratio < 3) out.push(`${el.textContent.trim().slice(0, 40)} (${ratio.toFixed(2)}:1, ${s.color} sobre rgb(${bg.r},${bg.g},${bg.b}))`);
    }
    return [...new Set(out)];
  });
}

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
async function download(page, clickFn) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), clickFn()]);
  const p = path.join(DL, dl.suggestedFilename());
  await dl.saveAs(p);
  return p;
}
function parseCsv(text) {
  return text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => {
    const out = []; let cell = "", q = false;
    for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"') { if (l[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ",") { out.push(cell); cell = ""; } else cell += c; }
    out.push(cell); return out;
  });
}

for (const vp of ["escritorio", "movil"]) {
  console.log(`\n== Vistas (${vp})`);
  const ctx = await newContext(browser, vp, { acceptDownloads: true });
  const page = await ctx.newPage();
  for (const s of [vis, rep, ojo, tem, pwa, acc, ext]) watch(page, s, vp);
  const email = uniqueEmail("vis");
  await register(page, { email });
  const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
  const [Y, M] = today.split("-").map(Number);
  const ym = `${Y}-${String(M).padStart(2, "0")}`;

  // ── 14. Cuenta vacía ─────────────────────────────────────────────────────
  for (const p of PAGES) {
    await vis.check(`Cuenta vacía: ${p} carga sin errores`, async () => {
      const r = await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
      expect(r.status() < 400, `HTTP ${r.status()}`);
      await healthCheck(page, vis, vp, `vacía ${p}`);
      await page.screenshot({ path: path.join(TEMAS, `claro-vacia-${slug(p)}-${vp}.png`), fullPage: true });
    }, { page, vp });
  }
  await vis.check("Resumen vacío: cambiar a «Mapa de gasto» no truena", async () => {
    await page.goto(`${BASE}/resumen`);
    await page.getByRole("button", { name: "Mapa de gasto" }).click();
    await page.waitForTimeout(800);
    await healthCheck(page, vis, vp, "mapa de gasto vacío");
  }, { page, vp });

  // ── Pocos datos ─────────────────────────────────────────────────────────
  await addTx(page, { vista: "ingreso", category: "Salario", amount: "1000", description: "pocos ingreso" });
  await addTx(page, { category: "Comida", amount: "45.50", description: "pocos gasto" });
  await vis.check("Pocos datos: dashboard muestra ingreso 1,000.00, gasto 45.50 y balance 954.50", async () => {
    await page.goto(`${BASE}/dashboard`);
    await healthCheck(page, vis, vp, "dashboard pocos datos");
    const t = norm(await page.locator("main").innerText());
    const miss = ["$1,000.00", "$45.50", "$954.50"].filter((m) => !t.includes(m));
    expect(!miss.length, `faltan ${miss.join(", ")}`);
  }, { page, vp, severidad: "Crítico" });
  await vis.check("Resumen: mes anterior sin datos y volver", async () => {
    await page.goto(`${BASE}/resumen`);
    const before = norm(await page.locator("main").innerText());
    await page.getByRole("button", { name: "Mes anterior" }).click();
    await page.waitForTimeout(700);
    await healthCheck(page, vis, vp, "resumen mes sin datos");
    const prev = norm(await page.locator("main").innerText());
    expect(!prev.includes("$954.50"), "el mes anterior muestra el balance de este mes");
    await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.waitForTimeout(700);
    const back = norm(await page.locator("main").innerText());
    expect(back.includes("$954.50") || back.includes("954.50"), "al volver no aparece el balance del mes");
    return before.includes("$954.50") ? "balance visible" : "balance no visible al cargar";
  }, { page, vp });
  await vis.check("Mapa de gasto con datos", async () => {
    await page.getByRole("button", { name: "Mapa de gasto" }).click();
    await page.waitForTimeout(800);
    await healthCheck(page, vis, vp, "mapa de gasto con datos");
    const t = norm(await page.locator("main").innerText());
    expect(t.includes("Comida"), "no aparece la categoría Comida");
  }, { page, vp });

  // ── Muchos datos: 500 movimientos en 13 meses (sembrados en la base local para esta cuenta de prueba)
  const comida = (await D.q(`select id from "Category" where "userId"=$1 and name='Comida'`, [userId]))[0].id;
  const salario = (await D.q(`select id from "Category" where "userId"=$1 and name='Salario'`, [userId]))[0].id;
  await D.q(
    `insert into "Transaction"(id, type, amount, date, description, "userId", "categoryId", "createdAt", "updatedAt", "isRecurring")
     select 'e2ev_' || $1 || '_' || g, case when g % 5 = 0 then 'INCOME'::"TransactionType" else 'EXPENSE'::"TransactionType" end, (g % 97) + 0.25,
            (date_trunc('month', $4::date) - interval '12 months')::date + (g % 390), 'masivo ' || g, $2, case when g % 5 = 0 then $5 else $3 end, now(), now(), false
     from generate_series(1, 500) g`,
    [vp, userId, comida, today, salario]
  ).catch(async (e) => { throw new Error("siembra: " + e.message); });

  for (const p of ["/dashboard", "/resumen", "/reportes"]) {
    await vis.check(`Muchos datos: ${p} carga en menos de 5 s`, async () => {
      const t0 = Date.now();
      await page.goto(BASE + p, { waitUntil: "load" });
      const ms = Date.now() - t0;
      await healthCheck(page, vis, vp, `muchos datos ${p}`);
      expect(ms < 5000, `tardó ${ms} ms`);
      return `${ms} ms`;
    }, { page, vp, severidad: "Menor" });
  }

  // ── 15. Reportes y exportes ─────────────────────────────────────────────
  const monthRows = await D.q(`select type, amount::numeric a from "Transaction" where "userId"=$1 and to_char(date,'YYYY-MM')=$2`, [userId, ym]);
  const expInc = monthRows.filter((r) => r.type === "INCOME").reduce((s, r) => s + Number(r.a), 0);
  const expExp = monthRows.filter((r) => r.type === "EXPENSE").reduce((s, r) => s + Number(r.a), 0);
  const fmt = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  await rep.check(`Reportes del mes: ingresos ${fmt(expInc)} y gastos ${fmt(expExp)}`, async () => {
    await page.goto(`${BASE}/reportes`);
    await page.waitForTimeout(1200);
    const t = norm(await page.locator("main").innerText());
    const miss = [fmt(expInc), fmt(expExp)].filter((m) => !t.includes(m));
    expect(!miss.length, `no aparece ${miss.join(", ")}`);
    const svgs = await page.locator("main svg.recharts-surface, main canvas, main svg[role=img], main svg").count();
    return `${svgs} gráficas/svg en la página`;
  }, { page, vp, severidad: "Crítico" });

  await rep.check("Reportes: mes anterior / siguiente cambian los totales", async () => {
    const a = norm(await page.locator("main").innerText());
    await page.getByRole("button", { name: "Mes anterior" }).click();
    await page.waitForTimeout(800);
    const b = norm(await page.locator("main").innerText());
    await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.waitForTimeout(800);
    expect(a !== b, "el contenido no cambió al ir al mes anterior");
  }, { page, vp });

  let csvMonth = null;
  await rep.check("Exportar CSV del mes: filas y suma cuadran con la base", async () => {
    await page.goto(`${BASE}/reportes`);
    csvMonth = await download(page, () => page.getByRole("button", { name: /CSV de / }).click());
    const rows = parseCsv(fs.readFileSync(csvMonth, "utf8"));
    const head = rows[0];
    const iAmt = head.indexOf("Monto"), iType = head.indexOf("Tipo");
    const data = rows.slice(1);
    const sum = (k) => data.filter((r) => new RegExp(k, "i").test(r[iType])).reduce((s, r) => s + Math.abs(Number(String(r[iAmt]).replace(/[$,]/g, ""))), 0);
    const inc = sum("ingreso"), ex = sum("gasto");
    expect(data.length === monthRows.length, `CSV ${data.length} filas, base ${monthRows.length}`);
    expect(Math.abs(inc - expInc) < 0.005 && Math.abs(ex - expExp) < 0.005, `CSV ingresos ${inc.toFixed(2)} gastos ${ex.toFixed(2)} vs base ${expInc.toFixed(2)} / ${expExp.toFixed(2)}`);
    return `${path.basename(csvMonth)}: ${data.length} filas; encabezado ${head.join("|")}`;
  }, { page, vp, severidad: "Importante" });

  await rep.check("Exportar todo el historial (CSV): filas = movimientos en la base", async () => {
    const p = await download(page, () => page.getByRole("button", { name: /Todo el historial/ }).click());
    const rows = parseCsv(fs.readFileSync(p, "utf8")).slice(1);
    const n = (await D.q(`select count(*)::int n from "Transaction" where "userId"=$1`, [userId]))[0].n;
    expect(rows.length === n, `CSV ${rows.length}, base ${n}`);
    const xss = rows.some((r) => r.some((c) => /^[=+\-@]/.test(c) && !/^-?\$?[\d.,]+$/.test(c)));
    return `${rows.length} filas${xss ? "; hay celdas que empiezan con = + - @ (riesgo de fórmula en Excel)" : ""}`;
  }, { page, vp });

  await rep.check("Exportar PDF del mes: se descarga y tiene contenido", async () => {
    const p = await download(page, () => page.getByRole("button", { name: /PDF de / }).click());
    const size = fs.statSync(p).size;
    const head = fs.readFileSync(p).subarray(0, 5).toString();
    expect(head === "%PDF-" && size > 5000, `archivo ${size} bytes, cabecera ${head}`);
    let imgs = "";
    try {
      const prefix = path.join(DL, `pdf-${vp}`);
      execFileSync("pdfimages", ["-png", "-f", "1", "-l", "1", p, prefix]);
      imgs = fs.readdirSync(DL).filter((f) => f.startsWith(`pdf-${vp}`)).join(", ");
    } catch (e) { imgs = "pdfimages no disponible"; }
    let text = "";
    try { text = execFileSync("pdftotext", [p, "-"]).toString().replace(/\s+/g, " ").slice(0, 120); } catch {}
    return `${path.basename(p)} ${Math.round(size / 1024)} KB; texto: «${text || "(sin texto: es una imagen)"}»; imágenes: ${imgs}`;
  }, { page, vp, severidad: "Importante" });

  // ── 16. Ojo (ocultar montos) ────────────────────────────────────────────
  await ojo.check("Activar el ojo y que persista al recargar", async () => {
    await page.goto(`${BASE}/dashboard`);
    await page.getByRole("button", { name: "Ocultar montos" }).first().click();
    await page.reload();
    const on = await page.evaluate(() => document.documentElement.classList.contains("hide-money"));
    expect(on, "se perdió al recargar");
  }, { page, vp });
  for (const p of [...PAGES, "/resumen#mapa"]) {
    await ojo.check(`Con el ojo activo no se ve ningún monto en ${p}`, async () => {
      await page.goto(BASE + p.replace("#mapa", ""), { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      if (p.endsWith("#mapa")) { await page.getByRole("button", { name: "Mapa de gasto" }).click(); await page.waitForTimeout(800); }
      if (p.startsWith("/dashboard?vista")) await page.locator("li", { hasText: "$" }).first().hover().catch(() => {});
      if (p === "/reportes") await page.locator("main svg .recharts-bar-rectangle, main svg path.recharts-sector, main svg .recharts-dot").first().hover().catch(() => {});
      await page.waitForTimeout(400);
      const leaks = await moneyLeaks(page);
      if (leaks.length) await page.screenshot({ path: path.join(OUT, "capturas", `ojo-${slug(p)}-${vp}.png`), fullPage: true });
      expect(!leaks.length, `se leen: ${leaks.join(" · ")}`);
    }, { page, vp });
  }
  await ojo.check("Con el ojo activo, el CSV y el PDF exportan los montos reales", async () => {
    await page.goto(`${BASE}/reportes`);
    const p = await download(page, () => page.getByRole("button", { name: /CSV de / }).click());
    const hasAmounts = /\d+\.\d{2}/.test(fs.readFileSync(p, "utf8"));
    return hasAmounts ? "el CSV trae montos aunque el ojo esté activo (decisión de diseño: el PDF también quita el ojo a propósito)" : "el CSV oculta montos";
  }, { page, vp, severidad: "Menor" });
  await page.getByRole("button", { name: "Mostrar montos" }).first().click().catch(() => {});

  // ── 17. Temas ────────────────────────────────────────────────────────────
  for (const theme of ["claro", "oscuro"]) {
    await page.goto(`${BASE}/dashboard`);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    if ((theme === "oscuro") !== isDark) await page.getByRole("button", { name: /Cambiar a modo (oscuro|claro)/ }).first().click();
    await page.waitForTimeout(400);
    for (const p of PAGES) {
      await tem.check(`Tema ${theme}: ${p} sin texto ilegible (contraste ≥ 3:1)`, async () => {
        await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(900);
        const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
        expect(dark === (theme === "oscuro"), `el tema no se mantuvo al navegar (dark=${dark})`);
        await page.screenshot({ path: path.join(TEMAS, `${theme}-${slug(p)}-${vp}.png`), fullPage: true });
        const low = await lowContrast(page);
        expect(low.length === 0, `${low.length} textos con poco contraste: ${low.slice(0, 4).join(" · ")}`);
      }, { page, vp, severidad: "Menor" });
    }
  }
  await tem.check("Tema oscuro persiste al recargar", async () => {
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.classList.contains("dark")), "volvió a claro");
  }, { page, vp, severidad: "Menor" });
  await page.getByRole("button", { name: "Cambiar a modo claro" }).first().click().catch(() => {});

  // ── F. Accesibilidad básica ─────────────────────────────────────────────
  for (const p of ["/dashboard?vista=gasto", "/cuentas", "/metas", "/recordatorios", "/perfil", "/categorias", "/importar", "/reportes"]) {
    await acc.check(`Campos y botones con nombre accesible en ${p}`, async () => {
      await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      for (const b of await page.getByRole("button", { name: /^\+ / }).all()) { if (await b.isVisible()) { await b.click().catch(() => {}); break; } }
      await page.waitForTimeout(300);
      const bad = await page.evaluate(() => {
        const name = (el) => el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent.trim()) || el.closest("label")?.textContent.trim() || (el.tagName === "BUTTON" || el.tagName === "A" ? el.textContent.trim() : "") || (el.getAttribute("placeholder") ? "" : "");
        const out = [];
        for (const el of document.querySelectorAll("input:not([type=hidden]), select, textarea, button, a[href]")) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || el.closest("[aria-hidden=true]")) continue;
          if (!name(el)) out.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.name ? "[name=" + el.name + "]" : ""}${el.getAttribute("placeholder") ? ` (solo placeholder «${el.getAttribute("placeholder")}»)` : ""}`);
        }
        return out;
      });
      expect(!bad.length, `sin nombre: ${bad.slice(0, 6).join(", ")}`);
    }, { page, vp, severidad: "Menor" });
  }
  if (vp === "escritorio") {
    await acc.check("Formulario de gasto completo solo con teclado (Tab/Espacio/Enter)", async () => {
      await page.goto(`${BASE}/dashboard?vista=gasto`);
      await page.waitForFunction(() => document.querySelector("#date")?.value);
      const n0 = (await D.q(`select count(*)::int n from "Transaction" where "userId"=$1`, [userId]))[0].n;
      // Primer chip de categoría con foco y Espacio
      const form = txForm(page);
      await form.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().focus();
      await page.keyboard.press("Space");
      await form.locator("#amount").focus();
      await page.keyboard.type("3.33");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1800);
      const n1 = (await D.q(`select count(*)::int n from "Transaction" where "userId"=$1`, [userId]))[0].n;
      expect(n1 === n0 + 1, "Enter en el monto no guardó");
    }, { page, vp });
    await acc.check("Foco visible al tabular (login y formulario)", async () => {
      const ctx2 = await newContext(browser, vp);
      const p2 = await ctx2.newPage();
      await p2.goto(`${BASE}/login`);
      const report = [];
      for (let i = 0; i < 8; i++) {
        await p2.keyboard.press("Tab");
        const info = await p2.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          const visible = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
          return { tag: el.tagName.toLowerCase(), label: (el.getAttribute("aria-label") || el.textContent || el.id || el.name || "").trim().slice(0, 30), visible };
        });
        if (info) report.push(`${info.tag}:${info.label}${info.visible ? "" : " (SIN foco visible)"}`);
      }
      await ctx2.close();
      const bad = report.filter((r) => r.includes("SIN"));
      expect(!bad.length, `orden: ${report.join(" → ")}`);
      return report.join(" → ");
    }, { page, vp, severidad: "Menor" });

    // ── 18. PWA ───────────────────────────────────────────────────────────
    await pwa.check("/instalar carga", async () => {
      const r = await page.goto(`${BASE}/instalar`);
      expect(r.status() === 200, `HTTP ${r.status()}`);
      await healthCheck(page, pwa, vp, "instalar");
    }, { page, vp });
    await pwa.check("Manifest válido e íconos 192/512/maskable cargan con su tamaño", async () => {
      const href = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href"));
      expect(href, "no hay <link rel=manifest>");
      const m = await (await page.request.get(new URL(href, BASE).href)).json();
      const out = [];
      for (const ic of m.icons) {
        const r = await page.request.get(new URL(ic.src, BASE).href);
        const b = await r.body();
        const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
        out.push(`${ic.src} ${r.status()} ${w}x${h}${ic.purpose ? " " + ic.purpose : ""}`);
        expect(r.status() === 200 && `${w}x${h}` === ic.sizes, `ícono ${ic.src}: ${r.status()} ${w}x${h} (declara ${ic.sizes})`);
      }
      expect(m.start_url && m.display && m.name, "faltan campos en el manifest");
      return `${m.name} · ${m.display} · ${out.join(" · ")}`;
    }, { page, vp });
    await pwa.check("Service worker registrado y activo", async () => {
      await page.goto(`${BASE}/dashboard`);
      const sw = await page.evaluate(async () => {
        const r = await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(() => res(null), 8000))]);
        return r ? r.active?.scriptURL : null;
      });
      expect(sw, "no hay service worker activo");
      return sw;
    }, { page, vp });
    await pwa.check("La app abre sin conexión (recargar /dashboard y navegar a /resumen)", async () => {
      await page.goto(`${BASE}/dashboard`);
      await page.waitForTimeout(4000); // deja que guarde las páginas para usar sin red
      await ctx.setOffline(true);
      let txt = "";
      try {
        await page.reload({ waitUntil: "domcontentloaded" });
        txt = norm(await page.locator("body").innerText());
        await page.locator('a[href="/resumen"]').first().click();
        await page.waitForTimeout(2000);
        txt += " || " + norm(await page.locator("body").innerText());
      } finally {
        await ctx.setOffline(false);
      }
      expect(!/ERR_INTERNET_DISCONNECTED|No hay conexión a Internet|dino/i.test(txt), "aparece la página de error del navegador");
      return txt.slice(0, 200);
    }, { page, vp });
  }

  // ── Montos extremos desde la interfaz normal (sin trucos) ───────────────
  await ext.check("Gasto de 100000000000 escrito en el formulario normal: mensaje de error, no pantalla de fallo", async () => {
    await page.goto(`${BASE}/dashboard?vista=gasto`);
    const form = txForm(page);
    await page.waitForFunction(() => document.querySelector("#date")?.value);
    await form.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
    await form.locator("#amount").fill("100000000000");
    const valid = await form.locator("#amount").evaluate((e) => e.validity.valid);
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(2500);
    const crash = await page.getByText("Algo salió mal").count();
    expect(!crash, `el navegador acepta el valor (válido=${valid}) y la app muestra «Algo salió mal»`);
  }, { page, vp, severidad: "Importante" });
  for (const [label, url, fill] of [
    ["Cuenta con saldo 100000000000", "/cuentas", async () => { await page.getByRole("button", { name: /\+ Nueva cuenta|Crear mi primera cuenta/ }).first().click(); await page.locator("#wallet-name-new").fill("Enorme"); await page.locator("#wallet-balance-new").fill("100000000000"); await page.getByRole("button", { name: "Crear cuenta" }).click(); }],
    ["Meta de 100000000000", "/metas", async () => { await page.getByRole("button", { name: /\+ Nueva meta|Crear/ }).first().click(); await page.locator("#goal-name").fill("Enorme"); await page.locator("#goal-target").fill("100000000000"); await page.getByRole("button", { name: "Crear meta" }).click(); }],
  ]) {
    await ext.check(`${label}: mensaje de error, no pantalla de fallo`, async () => {
      await page.goto(BASE + url);
      await fill();
      await page.waitForTimeout(2500);
      expect(!(await page.getByText("Algo salió mal").count()), "la app muestra «Algo salió mal»");
    }, { page, vp, severidad: "Importante" });
  }
  await ext.check("Meta: aportar más de la meta (1100 de 1000)", async () => {
    await page.goto(`${BASE}/metas`);
    await page.getByRole("button", { name: /\+ Nueva meta/ }).first().click();
    await page.locator("#goal-name").fill("Sobre E2E");
    await page.locator("#goal-target").fill("1000");
    await page.getByRole("button", { name: "Crear meta" }).click();
    await page.waitForTimeout(1500);
    const g = (await D.q(`select id from "Goal" where "userId"=$1 and name='Sobre E2E'`, [userId]))[0];
    const card = page.locator("div", { has: page.getByRole("button", { name: "Editar meta" }) }).filter({ hasText: "Sobre E2E" }).last();
    await card.getByRole("button", { name: "+ Agregar fondos" }).click();
    await page.locator(`#contribute-${g.id}`).fill("1100");
    await page.locator("form", { has: page.locator(`#contribute-${g.id}`) }).getByRole("button", { name: "Agregar" }).click();
    await page.waitForTimeout(1500);
    const c = (await D.q(`select "currentAmount"::text c from "Goal" where id=$1`, [g.id]))[0].c;
    await healthCheck(page, ext, vp, "meta sobrepasada");
    return `ahorrado ${c}; tarjeta «${norm(await card.innerText()).slice(0, 120)}»`;
  }, { page, vp, severidad: "Menor" });

  await deleteAccountViaUI(page, email);
  await ctx.close();
}
for (const s of [vis, rep, ojo, tem, pwa, acc, ext]) s.save();
await D.end();
await browser.close();
