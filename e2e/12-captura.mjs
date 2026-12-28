// Captura automática: clave que se ve una vez, POST /api/capture, bandeja "Por confirmar"
// (confirmar, editar, descartar, confirmar todos), correo con secreto, aislamiento entre usuarios,
// revocar → 401, límite por hora, y pantallas a 390/360/320 px sin desborde lateral.
// Necesita el servidor con CAPTURE_SECRET (E2E_CAPTURE_ENV = archivo con esa línea).
import fs from "node:fs";
import path from "node:path";
import { BASE, OUT, Suite, db, expect, launch, newContext, register } from "./lib.mjs";

const ENV = process.env.E2E_CAPTURE_ENV;
if (!ENV) throw new Error("Falta E2E_CAPTURE_ENV");
const SECRET = fs.readFileSync(ENV, "utf8").trim().split("=")[1];

const s = new Suite("captura");
const browser = await launch();
const D = await db();
const shot = (page, name) => page.screenshot({ path: path.join(OUT, "capturas", `captura-${name}.png`), fullPage: true });

const capture = (token, body, headers = {}) =>
  fetch(BASE + "/api/capture", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const email = (payload, secret = SECRET) =>
  fetch(BASE + "/api/capture/email", {
    method: "POST",
    headers: { "content-type": "application/json", ...(secret ? { "x-capture-secret": secret } : {}) },
    body: JSON.stringify(payload),
  });
const now = () => new Date().toISOString();
const buy = (p = {}) => ({ source: "applepay", merchant: "Super 99", amount: "4.50", card: "Visa ••1234", at: now(), ...p });

const ctxA = await newContext(browser, "movil");
const A = await ctxA.newPage();
const userA = await register(A);
const [{ id: aId }] = await D.q(`select id from "User" where email = $1`, [userA.email]);
let token = null;
let alias = null;

await s.check("Generar clave: se ve una vez; en la base solo queda el hash", async () => {
  await A.goto(BASE + "/conectar", { waitUntil: "networkidle" });
  await A.locator("[data-generate-key]").click();
  await A.locator("[data-token-once]").waitFor();
  token = (await A.getByTestId("copy-token-value").innerText()).trim();
  expect(/^ivz_[A-Za-z0-9_-]{43}$/.test(token), `clave con forma rara: ${token.slice(0, 8)}…`);
  expect(await A.getByText("no se vuelve a mostrar").count(), "falta el aviso");
  alias = (await A.getByTestId("copy-email-value").innerText()).trim().split("@")[0];
  expect(/^[a-z0-9]{16}$/.test(alias), `alias: ${alias}`);
  await shot(A, "conectar-clave-390");
  const [row] = await D.q(`select "tokenHash", prefix from "CaptureToken" where "userId" = $1`, [aId]);
  expect(row.tokenHash && row.tokenHash !== token && !JSON.stringify(row).includes(token.slice(4)), "la clave quedó en claro");
  expect(token.slice(4, 10) === row.prefix, "prefijo distinto");
  await A.reload({ waitUntil: "networkidle" });
  expect((await A.locator("[data-token-once]").count()) === 0, "la clave se volvió a mostrar al recargar");
  expect((await A.locator("[data-key-active]").innerText()).includes(`ivz_${row.prefix}`), "no muestra el prefijo");
});

await s.check("POST /api/capture: 202; la misma compra otra vez se une", async () => {
  const r1 = await capture(token, buy());
  const b1 = await r1.json();
  expect(r1.status === 202 && b1.deduped === false && b1.status === "PENDING", `${r1.status} ${JSON.stringify(b1)}`);
  expect(JSON.stringify(Object.keys(b1).sort()) === '["deduped","id","status"]', `responde de más: ${Object.keys(b1)}`);
  const r2 = await capture(token, buy({ amount: 4.5, merchant: "SUPER 99 #12" }));
  const b2 = await r2.json();
  expect(r2.status === 202 && b2.deduped === true && b2.id === b1.id, JSON.stringify(b2));
  expect((await capture(token, buy({ amount: "8.99", merchant: "NETFLIX.COM" }))).status === 202, "netflix");
  expect((await capture(token, buy({ amount: "3.00", merchant: "Kiosko" }))).status === 202, "kiosko");
});

await s.check("Sin clave, clave inválida, cookies o cuerpo malo → 401/400 sin detalles", async () => {
  for (const t of [null, "ivz_" + "A".repeat(43), "nada"]) {
    const r = await capture(t, buy());
    const b = await r.json();
    expect(r.status === 401 && JSON.stringify(b) === '{"error":"No autorizado"}', `${t?.slice(0, 6)} → ${r.status} ${JSON.stringify(b)}`);
  }
  // La sesión del navegador no sirve: solo la clave.
  const cookies = (await ctxA.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  expect((await capture(null, buy(), { cookie: cookies })).status === 401, "con cookie de sesión aceptó");
  for (const bad of [buy({ amount: 0 }), buy({ amount: 100000.5 }), buy({ merchant: "x".repeat(121) }), "{no json", buy({ source: "email" })]) {
    const r = await capture(token, bad);
    expect(r.status === 400, `${JSON.stringify(bad).slice(0, 40)} → ${r.status}`);
  }
  expect((await capture(token, "x".repeat(5000))).status === 413, "cuerpo grande");
});

await s.check("Bandeja: aparece con comercio, monto, tarjeta, hora y fuente; insignia y tarjeta del inicio", async () => {
  await A.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  const card = await A.locator("[data-pending-card]").innerText();
  expect(card.includes("Tienes 3 gastos por confirmar"), `tarjeta: ${card}`);
  expect((await A.locator("[data-pending-menu]").innerText()).includes("3"), "número sobre el botón del menú");
  await A.getByRole("button", { name: /Abrir menú/ }).click();
  expect((await A.locator("[data-pending-badge]").last().innerText()).trim() === "3", "insignia en el menú");
  await A.keyboard.press("Escape");
  await A.goto(BASE + "/por-confirmar", { waitUntil: "networkidle" });
  const rows = A.locator("[data-pending-id]");
  expect((await rows.count()) === 3, `filas: ${await rows.count()}`);
  const first = await rows.nth(0).innerText();
  expect(first.includes("Kiosko") && first.includes("$3.00"), `la más reciente primero: ${first}`);
  const superRow = await A.locator("[data-pending-id]", { hasText: "Super 99" }).innerText();
  expect(superRow.includes("••1234") && superRow.includes("Apple Pay") && /Hoy, /.test(superRow), superRow);
  await shot(A, "bandeja-390");
});

await s.check("Confirmar (un toque) con categoría elegida crea el gasto real", async () => {
  const row = A.locator("[data-pending-id]", { hasText: "Super 99" });
  const id = await row.getAttribute("data-pending-id");
  await row.locator("select").selectOption("new:Comida");
  await row.getByRole("button", { name: "Confirmar" }).click();
  await A.getByRole("status").filter({ hasText: "Confirmado: Super 99" }).waitFor();
  const [p] = await D.q(`select status, "transactionId" from "PendingExpense" where id = $1`, [id]);
  expect(p.status === "CONFIRMED" && p.transactionId, JSON.stringify(p));
  const [t] = await D.q(`select t.type, t.amount::text, t.description, c.name from "Transaction" t join "Category" c on c.id = t."categoryId" where t.id = $1`, [p.transactionId]);
  expect(t.type === "EXPENSE" && t.amount === "4.50" && t.description === "Super 99" && t.name === "Comida", JSON.stringify(t));
});

await s.check("Descartar lo quita sin crear gasto", async () => {
  const row = A.locator("[data-pending-id]", { hasText: "NETFLIX" });
  const id = await row.getAttribute("data-pending-id");
  await row.getByRole("button", { name: "Descartar" }).click();
  await A.getByRole("status").filter({ hasText: "Descartado" }).waitFor();
  const [p] = await D.q(`select status, "transactionId" from "PendingExpense" where id = $1`, [id]);
  expect(p.status === "DISCARDED" && !p.transactionId, JSON.stringify(p));
  expect((await A.locator("[data-pending-id]", { hasText: "NETFLIX" }).count()) === 0, "sigue en pantalla");
});

await s.check("Editar y confirmar: inputs de 16 px; guarda monto y comercio corregidos", async () => {
  const row = A.locator("[data-pending-id]", { hasText: "Kiosko" });
  const id = await row.getAttribute("data-pending-id");
  await row.getByRole("button", { name: "Editar" }).click();
  const small = await row.evaluate((el) =>
    [...el.querySelectorAll("input, select")].filter((x) => parseFloat(getComputedStyle(x).fontSize) < 16).length
  );
  expect(small === 0, `${small} campos con letra < 16 px`);
  await shot(A, "editar-390");
  await row.locator(`#edit-${id}-amount`).fill("3,25");
  await row.locator(`#edit-${id}-merchant`).fill("Kiosko Central");
  await row.getByRole("button", { name: "Guardar y confirmar" }).click();
  await A.getByRole("status").filter({ hasText: "Kiosko Central" }).waitFor();
  const [t] = await D.q(`select t.amount::text, t.description from "PendingExpense" p join "Transaction" t on t.id = p."transactionId" where p.id = $1`, [id]);
  expect(t?.amount === "3.25" && t.description === "Kiosko Central", JSON.stringify(t));
});

await s.check("Confirmar todos con hoja de confirmación", async () => {
  await capture(token, buy({ amount: "10.00", merchant: "Farmacia Arrocha" }));
  await capture(token, buy({ amount: "2.50", merchant: "Cafe Duran" }));
  await A.reload({ waitUntil: "networkidle" });
  await A.getByRole("button", { name: /Confirmar todos \(2\)/ }).click();
  const sheet = A.getByRole("dialog");
  await sheet.waitFor();
  expect((await sheet.innerText()).includes("$12.50"), "la hoja no dice el total");
  // Nada encima del botón (el + flotante quedaba encima).
  const covered = await sheet.getByRole("button", { name: "Confirmar todos" }).evaluate((b) => {
    const r = b.getBoundingClientRect();
    return [[0.5, 0.5], [0.9, 0.5], [0.1, 0.5]].some(([x, y]) => !b.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)));
  });
  expect(!covered, "algo tapa el botón de la hoja");
  await shot(A, "hoja-390");
  await sheet.getByRole("button", { name: "Confirmar todos" }).click();
  await A.getByRole("status").filter({ hasText: "2 gastos confirmados" }).waitFor();
  await A.locator("[data-pending-empty]").waitFor();
  const [n] = await D.q(`select count(*)::int n from "PendingExpense" where "userId" = $1 and status = 'PENDING'`, [aId]);
  expect(n.n === 0, `quedan ${n.n}`);
  await shot(A, "vacia-390");
});

await s.check("Correo: secreto obligatorio, alias desconocido 404, compra, código de Gmail y no entendidos", async () => {
  const msg = { alias, from: "alertas@banco.example", subject: "Compra aprobada", text: "Compra con tarjeta terminada en 5678 en RIBA SMITH por $21.40", date: new Date().toUTCString() };
  expect((await email(msg, null)).status === 401, "sin secreto");
  expect((await email(msg, SECRET + "x")).status === 401, "secreto malo");
  expect((await email({ ...msg, alias: "zzzzzzzzzzzzzzzz" })).status === 404, "alias desconocido");
  const r = await email(msg);
  const b = await r.json();
  expect(r.status === 202 && b.kind === "expense", JSON.stringify(b));
  const [p] = await D.q(`select merchant, "amountCents", "cardLast4", sources from "PendingExpense" where id = $1`, [b.id]);
  expect(p.merchant === "RIBA SMITH" && p.amountCents === 2140 && p.cardLast4 === "5678" && p.sources.join() === "email", JSON.stringify(p));
  const g = await email({ alias, from: "Gmail <forwarding-noreply@google.com>", subject: "(#481516234) Gmail Forwarding Confirmation", text: "Confirmation code: 481516234" });
  expect((await g.json()).kind === "gmail-code", "código de Gmail");
  const u = await email({ ...msg, subject: "Boletín", text: "Nada que ver aquí" });
  expect((await u.json()).kind === "unparsed", "no entendido");
  await A.goto(BASE + "/conectar", { waitUntil: "networkidle" });
  expect((await A.locator("[data-gmail-code]").innerText()).includes("481516234"), "no muestra el código de Gmail");
  expect((await A.locator("[data-unparsed]").innerText()).trim() === "1", "contador de no entendidos");
  expect(!(await A.locator("[data-last-capture]").innerText()).includes("Aún"), "última captura");
  // Nada del texto original en la base.
  const leaks = await D.q(
    `select (select count(*) from "PendingExpense" where merchant ilike '%terminada%' or merchant ilike '%compra con%')::int a,
            (select count(*) from "ErrorLog" where message ilike '%RIBA%' or message ilike '%Boletín%')::int b`
  );
  expect(leaks[0].a === 0 && leaks[0].b === 0, JSON.stringify(leaks[0]));
});

await s.check("Usuario B no ve lo del A, y la clave de A nunca crea nada para B", async () => {
  const ctxB = await newContext(browser, "escritorio");
  const B = await ctxB.newPage();
  const userB = await register(B);
  const [{ id: bId }] = await D.q(`select id from "User" where email = $1`, [userB.email]);
  await capture(token, buy({ amount: "7.77", merchant: "Solo de A" }));
  await B.goto(BASE + "/por-confirmar", { waitUntil: "networkidle" });
  expect((await B.locator("[data-pending-empty]").count()) === 1, "B no ve su bandeja vacía");
  expect((await B.getByText("Solo de A").count()) === 0, "B ve el gasto de A");
  expect((await B.locator("[data-pending-badge]").count()) === 0, "B tiene insignia");
  const [n] = await D.q(`select count(*)::int n from "PendingExpense" where "userId" = $1`, [bId]);
  expect(n.n === 0, "se creó algo para B");
  await B.goto(BASE + "/conectar", { waitUntil: "networkidle" });
  const bAlias = (await B.getByTestId("copy-email-value").innerText()).split("@")[0];
  expect(bAlias !== alias, "mismo alias para dos usuarios");
  expect((await B.locator("[data-gmail-code]").count()) === 0, "B ve el código de Gmail de A");
  await ctxB.close();
});

await s.check("Revocar → la clave da 401 y el correo 404; regenerar vuelve a encender", async () => {
  await A.goto(BASE + "/conectar", { waitUntil: "networkidle" });
  await A.locator("[data-revoke]").click();
  await A.getByRole("dialog").getByRole("button", { name: "Revocar" }).click();
  await A.getByRole("status").filter({ hasText: "Captura apagada" }).waitFor();
  expect((await capture(token, buy())).status === 401, "clave revocada aceptada");
  expect((await email({ alias, from: "a@b.example", subject: "Compra", text: "Compra en X por $1.00" })).status === 404, "correo con captura apagada");
  await A.reload({ waitUntil: "networkidle" });
  await A.locator("[data-capture-off]").waitFor();
  await A.locator("[data-generate-key]").click();
  const fresh = (await A.getByTestId("copy-token-value").innerText()).trim();
  expect(fresh !== token, "misma clave");
  expect((await capture(fresh, buy({ amount: "1.11" }))).status === 202, "la nueva no sirve");
  expect((await capture(token, buy())).status === 401, "la vieja revive");
  const sameAlias = (await A.getByTestId("copy-email-value").innerText()).split("@")[0];
  expect(sameAlias === alias, "cambió la dirección de correo");
  token = fresh;
});

await s.check("Límite: 60 por hora por clave → 429", async () => {
  // Ya usó algunas en esta hora (la clave nueva reinicia su contador).
  let status = 0;
  let i = 0;
  for (; i < 70; i++) {
    status = (await capture(token, buy({ amount: String(20 + i), merchant: `Tienda ${i}` }))).status;
    if (status === 429) break;
  }
  expect(status === 429 && i === 59, `429 en la petición ${i + 2} (esperado la 61)`);
});

for (const width of [390, 360, 320]) {
  await s.check(`Sin desborde lateral a ${width} px (bandeja, edición, conectar, inicio)`, async () => {
    const ctx = await browser.newContext({ viewport: { width, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, storageState: await ctxA.storageState() });
    const p = await ctx.newPage();
    const over = async (label) => {
      const o = await p.evaluate(() => {
        const main = document.querySelector("main");
        return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, main ? main.scrollWidth - main.clientWidth : 0);
      });
      expect(o <= 1, `${label}: ${o}px de desborde a ${width}`);
    };
    await p.goto(BASE + "/por-confirmar", { waitUntil: "networkidle" });
    await over("bandeja");
    // Nada de la barra superior encima del logo.
    const clash = await p.evaluate(() => {
      const logo = document.querySelector('header a[aria-label="Inverza — inicio"]')?.getBoundingClientRect();
      if (!logo) return "sin logo";
      const others = [...document.querySelectorAll("header button, header a")].filter((el) => el.getAttribute("aria-label") !== "Inverza — inicio");
      const hit = others.find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.left < logo.right - 1 && r.right > logo.left + 1;
      });
      return hit ? hit.getAttribute("aria-label") || hit.textContent : null;
    });
    expect(!clash, `a ${width}px se monta sobre el logo: ${clash}`);
    await p.locator("[data-pending-id]").first().getByRole("button", { name: "Editar" }).click();
    await over("edición");
    await p.screenshot({ path: path.join(OUT, "capturas", `captura-bandeja-${width}.png`) });
    await p.goto(BASE + "/conectar", { waitUntil: "networkidle" });
    await over("conectar");
    await p.screenshot({ path: path.join(OUT, "capturas", `captura-conectar-${width}.png`), fullPage: true });
    await p.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
    await over("inicio");
    await ctx.close();
  });
}

await s.check("Escritorio: insignia en el menú lateral", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, storageState: await ctxA.storageState() });
  const p = await ctx.newPage();
  await p.goto(BASE + "/por-confirmar", { waitUntil: "networkidle" });
  const badge = await p.locator("[data-pending-badge]").innerText();
  expect(Number(badge) >= 50, `insignia: ${badge}`);
  await p.screenshot({ path: path.join(OUT, "capturas", "captura-bandeja-escritorio.png") });
  await ctx.close();
});

await s.check("Borrar la cuenta borra clave, pendientes y códigos (cascada)", async () => {
  await D.q(`delete from "User" where id = $1`, [aId]);
  const [n] = await D.q(
    `select (select count(*) from "CaptureToken" where "userId" = $1)::int + (select count(*) from "PendingExpense" where "userId" = $1)::int + (select count(*) from "ForwardingVerification" where "userId" = $1)::int n`,
    [aId]
  );
  expect(n.n === 0, `quedaron ${n.n}`);
});

s.save();
await ctxA.close();
await D.end();
await browser.close();
