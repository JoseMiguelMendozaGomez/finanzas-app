// Borra desde la app (Perfil → Eliminar mi cuenta) las cuentas de prueba que quedaron de corridas interrumpidas.
import { db, launch, newContext, login, deleteAccountViaUI } from "./lib.mjs";
const D = await db();
const users = await D.q(`select email from "User" where email like 'e2e+%@example.test'`);
const browser = await launch();
for (const { email } of users) {
  const ctx = await newContext(browser, "escritorio");
  const page = await ctx.newPage();
  try { await login(page, email); await deleteAccountViaUI(page, email); console.log("borrada", email); }
  catch (e) { console.log("no se pudo borrar", email, e.message.split("\n")[0]); }
  await ctx.close();
}
console.log("quedan:", (await D.q(`select count(*)::int n from "User" where email like 'e2e+%'`))[0].n);
await D.end(); await browser.close();
