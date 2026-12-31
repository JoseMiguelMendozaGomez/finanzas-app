import { test } from "node:test";
import assert from "node:assert/strict";
import { chromeIntentUrl, detectInAppBrowser, isAndroid } from "@/lib/in-app-browser";

test("detecta los navegadores internos de redes sociales", () => {
  const cases: [string, string | null][] = [
    [
      "Mozilla/5.0 (Linux; Android 13; SM-A135M Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 trill_370504 JsSdk/1.0 NetType/4G Channel/googleplay AppName/musical_ly app_version/37.5.4 ByteLocale/es BytedanceWebview/d8a21c6",
      "TikTok",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_35.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/es Region/PA",
      "TikTok",
    ],
    [
      "Mozilla/5.0 (Linux; Android 14; moto g54 5G Build/U1TDS34.94-12-9-10; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.105 Mobile Safari/537.36 Instagram 359.0.0.59.89 Android (34/14; 400dpi; 1080x2400; motorola; moto g54 5G; cancunf; mt6855; es_US; 671132167)",
      "Instagram",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.37.106;FBBV/671204343;FBDV/iPhone14,7;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/es_LA;FBOP/5;FBRV/0]",
      "Facebook",
    ],
    ["Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", null],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", null],
    ["Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 InverzaApp", null],
  ];
  for (const [ua, expected] of cases) assert.equal(detectInAppBrowser(ua), expected, ua.slice(0, 60));
  assert.equal(detectInAppBrowser(null), null);
  assert.equal(detectInAppBrowser(""), null);
});

test("Android vs iPhone", () => {
  assert.equal(isAndroid("Mozilla/5.0 (Linux; Android 13; wv) musical_ly"), true);
  assert.equal(isAndroid("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) musical_ly"), false);
});

test("enlace para abrir en Chrome conserva ruta y ?ref=", () => {
  assert.equal(
    chromeIntentUrl("https://inverza.dev/registro?ref=tiktok-video1"),
    "intent://inverza.dev/registro?ref=tiktok-video1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Finverza.dev%2Fregistro%3Fref%3Dtiktok-video1;end"
  );
  assert.equal(chromeIntentUrl("javascript:alert(1)"), null);
  assert.equal(chromeIntentUrl("no es url"), null);
});
