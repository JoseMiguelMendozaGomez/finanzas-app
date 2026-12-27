// 17b. Temas claro/oscuro con verificador de contraste que entiende colores oklch (Tailwind 4).
import path from "node:path";
import fs from "node:fs";
import { BASE, OUT, Suite, db, expect, launch, newContext, watch, register, deleteAccountViaUI, uniqueEmail, txForm, slug } from "./lib.mjs";
const tem = new Suite("temas");
const browser = await launch();
const TEMAS = path.join(OUT, "capturas", "temas");
fs.mkdirSync(TEMAS, { recursive: true });
const PAGES = ["/dashboard", "/dashboard?vista=gasto", "/dashboard?vista=ingreso", "/resumen", "/reportes", "/cuentas", "/categorias", "/metas", "/recordatorios", "/importar", "/perfil", "/comentarios", "/usar-como-app", "/login", "/registro", "/privacidad", "/instalar"];
/** Elementos de texto con contraste bajo (< 3:1) contra su fondo real. */
async function lowContrast(page) {
  return page.evaluate(() => {
    const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
    const toRgb = (c) => { if (!c || c === "transparent") return { r: 0, g: 0, b: 0, a: 0 }; cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; const alpha = (c.match(/\/\s*([\d.]+%?)\s*\)$/) || c.match(/rgba\([^)]*,\s*([\d.]+)\)$/) || [])[1]; return { r: d[0], g: d[1], b: d[2], a: alpha ? (alpha.endsWith("%") ? parseFloat(alpha) / 100 : Number(alpha)) : d[3] / 255 }; };
    const parse = (c) => toRgb(c); const _old = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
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


for (const vp of ["escritorio", "movil"]) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  watch(page, tem, vp);
  const email = uniqueEmail("tem");
  await register(page, { email });
  await page.goto(BASE + "/dashboard?vista=gasto");
  const f = txForm(page);
  await page.waitForFunction(() => document.querySelector("#date")?.value);
  await f.locator('button[type="button"]').filter({ hasText: /^\s*Comida\s*$/ }).first().click();
  await f.locator("#amount").fill("12");
  await f.locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);
  for (const theme of ["claro", "oscuro"]) {
    await page.goto(BASE + "/dashboard");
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
    await page.goto(BASE + "/dashboard");
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.classList.contains("dark")), "volvió a claro");
  }, { page, vp, severidad: "Menor" });
  await page.getByRole("button", { name: "Cambiar a modo claro" }).first().click().catch(() => {});
  await deleteAccountViaUI(page, email);
  await ctx.close();
}
tem.save();
await browser.close();
