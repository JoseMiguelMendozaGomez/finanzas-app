// Verifica la librería de envío contra el estándar: descifra lo que produce (RFC 8291, aes128gcm)
// con una implementación independiente y comprueba la firma VAPID (RFC 8292, ES256).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPushPayload } from "@block65/webcrypto-web-push";

const subtle = globalThis.crypto.subtle;
const b64u = (b: Uint8Array) => Buffer.from(b).toString("base64url");
const fromB64u = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));
type Bytes = Uint8Array<ArrayBuffer>;
const concat = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(new ArrayBuffer(parts.reduce((n, p) => n + p.length, 0)));
  let o = 0;
  for (const p of parts) (out.set(p, o), (o += p.length));
  return out;
};
async function hmac(key: Bytes, data: Bytes): Promise<Bytes> {
  const k = await subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle.sign("HMAC", k, data));
}
// HKDF con un solo bloque de salida (≤ 32 bytes), como en RFC 8291.
async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, len: number) {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, concat(info, new Uint8Array([1])))).slice(0, len);
}
const te = new TextEncoder();
const enc = (t: string) => concat(te.encode(t));

async function vapidPair() {
  const kp = (await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await subtle.exportKey("jwk", kp.privateKey);
  const pub = new Uint8Array(await subtle.exportKey("raw", kp.publicKey));
  return { publicKey: b64u(pub), privateKey: jwk.d!, verifyKey: kp.publicKey };
}

test("cifrado aes128gcm: el navegador puede descifrar el aviso", async () => {
  // "Navegador": par ECDH y secreto de 16 bytes, como entrega PushSubscription.
  const ua = (await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const uaPublic = new Uint8Array(await subtle.exportKey("raw", ua.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  const vapid = await vapidPair();
  const payload = { title: "Mañana vence: Internet", body: "Toca para verlo", url: "/recordatorios", tag: "r1" };

  const req = await buildPushPayload(
    { data: payload, options: { ttl: 3600, urgency: "normal" } },
    { endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys: { p256dh: b64u(uaPublic), auth: b64u(authSecret) } },
    { subject: "mailto:prueba@example.test", publicKey: vapid.publicKey, privateKey: vapid.privateKey }
  );
  assert.equal(req.headers["content-encoding"], "aes128gcm");
  assert.equal(req.headers.ttl, "3600");
  assert.equal(req.headers.urgency, "normal");

  // Encabezado del registro: salt(16) | rs(4) | idlen(1) | keyid (= clave pública efímera del servidor).
  const body = req.body;
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen);
  const ciphertext = body.slice(21 + idlen);
  assert.equal(idlen, 65);

  const asKey = await subtle.importKey("raw", asPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, concat(enc("WebPush: info\0"), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc("Content-Encoding: nonce\0"), 12);
  const key = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ciphertext));

  // Último registro: datos | 0x02 | relleno de ceros.
  let end = plain.length - 1;
  while (end >= 0 && plain[end] === 0) end--;
  assert.equal(plain[end], 2, "falta el delimitador de fin de registro");
  assert.deepEqual(JSON.parse(new TextDecoder().decode(plain.slice(0, end))), payload);
});

test("firma VAPID: ES256 válida, para el origen del servicio y con la clave pública", async () => {
  const vapid = await vapidPair();
  const ua = (await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const req = await buildPushPayload(
    { data: { title: "x" }, options: { ttl: 60 } },
    {
      endpoint: "https://web.push.apple.com/QGx",
      expirationTime: null,
      keys: { p256dh: b64u(new Uint8Array(await subtle.exportKey("raw", ua.publicKey))), auth: b64u(new Uint8Array(16)) },
    },
    { subject: "mailto:prueba@example.test", publicKey: vapid.publicKey, privateKey: vapid.privateKey }
  );
  const m = /^vapid t=([^,]+),\s*k=(.+)$/.exec(req.headers.authorization);
  assert.ok(m, req.headers.authorization.slice(0, 20));
  const [, jwt, k] = m;
  assert.equal(k, vapid.publicKey);
  const [h, p, s] = jwt.split(".");
  const header = JSON.parse(Buffer.from(h, "base64url").toString());
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  assert.equal(header.alg, "ES256");
  assert.equal(claims.aud, "https://web.push.apple.com");
  assert.equal(claims.sub, "mailto:prueba@example.test");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 24 * 3600, "exp fuera de rango");
  const ok = await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, vapid.verifyKey, fromB64u(s), te.encode(`${h}.${p}`));
  assert.ok(ok, "firma inválida");
});
