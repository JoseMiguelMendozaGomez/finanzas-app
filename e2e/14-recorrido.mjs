// Recorrido guiado de bienvenida (5 pasos, se puede omitir) y tema claro por defecto.
import path from "node:path";
import { BASE, OUT, Suite, expect, launch, newContext, watch, healthCheck, register, deleteAccountViaUI, uniqueEmail } from "./lib.mjs";

const s = new Suite("recorrido");
const browser = await launch();
const isDark = (page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, "capturas", `recorrido-${name}.png`) });

for (const vp of ["movil", "escritorio"]) {
  // El sistema pide oscuro, pero la app debe abrir en claro.
  const ctx = await newContext(browser, vp, { tour: true, colorScheme: "dark" });
  const page = await ctx.newPage();
  watch(page, s, vp);
  const email = uniqueEmail("tour");

  await s.check("Cuenta nueva: tema claro aunque el sistema esté en oscuro", async () => {
    await register(page, { email });
    expect(!(await isDark(page)), "abrió en oscuro");
  }, { page, vp });

  await s.check("Recorrido: 5 pasos con Siguiente y ¡Listo!", async () => {
    await page.locator("[data-tour-bubble]").waitFor({ timeout: 10000 });
    for (let i = 1; i <= 5; i++) {
      const txt = await page.locator("[data-tour-bubble]").innerText();
      expect(txt.includes(`Paso ${i} de 5`), `esperaba paso ${i}: ${txt.slice(0, 40)}`);
      await page.waitForTimeout(400);
      await shot(page, `${vp}-paso-${i}`);
      // La nube no se sale de la pantalla.
      const b = await page.locator("[data-tour-bubble]").boundingBox();
      const w = page.viewportSize();
      expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= w.width && b.y + b.height <= w.height, `nube fuera de pantalla en paso ${i}`);
      await page.locator("[data-tour-next]").click();
    }
    expect((await page.locator("[data-tour-overlay]").count()) === 0, "no se cerró");
  }, { page, vp });

  await s.check("Recorrido visto no vuelve a salir", async () => {
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(1500);
    expect((await page.locator("[data-tour-overlay]").count()) === 0, "volvió a salir");
    expect(await page.locator("[data-first-visit]").isVisible(), "falta la tarjeta de primer gasto");
    await healthCheck(page, s, vp, "dashboard primer contacto");
  }, { page, vp });

  await s.check("Oscuro elegido a mano se recuerda", async () => {
    await page.getByRole("button", { name: "Cambiar a modo oscuro" }).first().click();
    await page.waitForTimeout(300);
    expect(await isDark(page), "no cambió a oscuro");
    await page.reload({ waitUntil: "load" });
    expect(await isDark(page), "no se recordó el oscuro");
  }, { page, vp });

  await deleteAccountViaUI(page, email);
  await ctx.close();

  // Otra cuenta: Omitir cierra todo de una vez.
  const ctx2 = await newContext(browser, vp, { tour: true });
  const p2 = await ctx2.newPage();
  watch(p2, s, vp);
  const email2 = uniqueEmail("tour");
  await s.check("Omitir cierra el recorrido y no vuelve", async () => {
    await register(p2, { email: email2 });
    await p2.locator("[data-tour-skip]").click({ timeout: 10000 });
    expect((await p2.locator("[data-tour-overlay]").count()) === 0, "no se cerró");
    await p2.reload({ waitUntil: "load" });
    await p2.waitForTimeout(1500);
    expect((await p2.locator("[data-tour-overlay]").count()) === 0, "volvió a salir");
  }, { page: p2, vp });
  await deleteAccountViaUI(p2, email2);
  await ctx2.close();
}

await browser.close();
s.save();
