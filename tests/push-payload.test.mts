import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPayload, plainText, safeUrl } from "@/lib/push/payload";
import { safeEqual } from "@/lib/security/safe-equal";

test("el contenido del aviso queda en texto plano y corto", () => {
  assert.equal(plainText("<b>Hola</b> <script>x</script>mundo", 80), "Hola xmundo");
  assert.equal(plainText("a\u0000b\nc", 80), "a b c");
  assert.equal(plainText("x".repeat(500), 80).length, 80);
  const p = buildPayload({ title: "<img src=x onerror=alert(1)>", body: "y".repeat(300), url: "/perfil" });
  assert.equal(p.title, "Inverza");
  assert.equal(p.body.length, 200);
});

test("la URL del aviso nunca sale de la app", () => {
  assert.equal(safeUrl("/recordatorios"), "/recordatorios");
  assert.equal(safeUrl("/cuentas?x=1"), "/cuentas?x=1");
  for (const bad of ["https://evil.test", "//evil.test/x", "javascript:alert(1)", "/\\evil.test", "recordatorios"]) {
    assert.equal(safeUrl(bad), "/dashboard", bad);
  }
});

test("comparación de secretos", async () => {
  assert.equal(await safeEqual("Bearer abc", "Bearer abc"), true);
  assert.equal(await safeEqual("Bearer abc", "Bearer abd"), false);
  assert.equal(await safeEqual("", "Bearer abc"), false);
});

test("solo se aceptan servicios de push conocidos", async () => {
  const { isAllowedPushEndpoint } = await import("@/lib/push/hosts");
  for (const ok of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://web.push.apple.com/QGx",
    "https://api.push.apple.com/x",
    "https://updates.push.services.mozilla.com/wpush/v2/x",
    "https://wns2-par02p.notify.windows.com/w/?token=x",
  ]) assert.equal(isAllowedPushEndpoint(ok), true, ok);
  for (const bad of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://evil.test/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.test/x",
    "https://evilpush.apple.com/x",
    "https://push.apple.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://user:pw@fcm.googleapis.com/x",
    "https://127.0.0.1:9/x",
    "no es url",
  ]) assert.equal(isAllowedPushEndpoint(bad), false, bad);
});
