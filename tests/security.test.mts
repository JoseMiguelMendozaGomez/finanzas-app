import { test } from "node:test";
import assert from "node:assert/strict";
import { hashToken, newToken, VERIFY_PREFIX } from "../lib/auth/tokens";
import { cleanRef } from "../lib/analytics";

test("los enlaces se guardan como hash, no en texto plano", () => {
  const { token, hash } = newToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, hash);
  assert.equal(hashToken(token), hash);
  assert.notEqual(newToken().token, token, "cada enlace es distinto");
});

test("el prefijo separa verificación de recuperación", () => {
  assert.equal(VERIFY_PREFIX, "verify:");
});

test("la etiqueta ?ref= solo acepta texto seguro", () => {
  assert.equal(cleanRef("TikTok-Video1"), "tiktok-video1");
  assert.equal(cleanRef("<script>"), null);
  assert.equal(cleanRef("a".repeat(41)), null);
  assert.equal(cleanRef("x' OR 1=1"), null);
  assert.equal(cleanRef(""), null);
});
