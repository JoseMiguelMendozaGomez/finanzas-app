import { test } from "node:test";
import assert from "node:assert/strict";
import { countryName, describeBrowser } from "@/lib/auth/device-name";

test("nombre del navegador para el aviso de inicio de sesión", () => {
  const cases: [string, string][] = [
    ["Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", "Chrome en Android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Safari en iPhone o iPad"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0", "Edge en Windows"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14.1; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox en Mac"],
    ["Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36", "Samsung Internet en Android"],
    ["Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 InverzaApp", "la app de Inverza en Android"],
    ["curl/8.5", "un navegador"],
  ];
  for (const [ua, expected] of cases) assert.equal(describeBrowser(ua), expected);
  assert.equal(describeBrowser(null), "un navegador desconocido");
});

test("país en español desde el código de Cloudflare", () => {
  assert.equal(countryName("PA"), "Panamá");
  assert.equal(countryName("XX"), null);
  assert.equal(countryName("T1"), null);
  assert.equal(countryName("<script>"), null);
  assert.equal(countryName(null), null);
});
