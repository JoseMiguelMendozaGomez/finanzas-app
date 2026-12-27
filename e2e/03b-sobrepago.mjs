// 9b. Sobrepago de tarjeta: ¿a dónde va el saldo a favor?
import { BASE, Suite, db, expect, launch, newContext, watch, register, deleteAccountViaUI, uniqueEmail } from "./lib.mjs";
const s = new Suite("cuentas-sobrepago");
const browser = await launch();
const D = await db();
const ctx = await newContext(browser, "escritorio");
const page = await ctx.newPage();
watch(page, s, "escritorio");
const email = uniqueEmail("sobre");
await register(page, { email });
const userId = (await D.q(`select id from "User" where email=$1`, [email]))[0].id;
// Datos sembrados en la base local para esta cuenta de prueba: banco 1000, tarjeta debe 100, pago 300.
await D.q(`insert into "Wallet"(id,"userId",name,kind,"initialBalance","createdAt","updatedAt") values ('e2e_b_'||$1,$1,'Banco S','BANK',1000,now(),now()),('e2e_t_'||$1,$1,'Tarjeta S','CREDIT_CARD',-100,now(),now())`, [userId]);
await D.q(`insert into "Transfer"(id,"userId","fromWalletId","toWalletId",amount,date,"createdAt") values ('e2e_tr_'||$1,$1,'e2e_b_'||$1,'e2e_t_'||$1,300,now(),now())`, [userId]).catch(async (e) => {
  await D.q(`insert into "Transfer"(id,"userId","fromWalletId","toWalletId",amount,date) values ('e2e_tr_'||$1,$1,'e2e_b_'||$1,'e2e_t_'||$1,300,now())`, [userId]);
});
await s.check("Pagar 300 a una tarjeta que debe 100: el saldo a favor (200) no desaparece", async () => {
  await page.goto(`${BASE}/cuentas`);
  const total = (await page.getByText("Tu dinero hoy").locator("..").innerText()).replace(/\s+/g, " ");
  const card = (await page.locator("div.p-5", { has: page.locator("p", { hasText: /^Tarjeta S$/ }) }).first().innerText()).replace(/\s+/g, " ");
  // Dinero real: banco 700 + saldo a favor 200 = 900
  expect(total.includes("$900.00"), `«${total}» · tarjeta «${card.slice(0, 90)}» (esperado $900.00: banco 700 + 200 a favor)`);
}, { page, severidad: "Importante" });
await deleteAccountViaUI(page, email);
s.save();
await D.end();
await browser.close();
