# Captura automática de gastos

Las compras llegan solas a **Por confirmar** (`/por-confirmar`) por dos vías y la persona las confirma
con un toque. Configuración del usuario en `/conectar` (desde Perfil › Captura automática).

| Vía | Cómo entra | Autenticación |
|---|---|---|
| Apple Pay (iPhone) | Automatización de Atajos → `POST /api/capture` | `Authorization: Bearer ivz_…` (clave por usuario) |
| Correo del banco | Reenvío → Email Routing → Worker `workers/email-capture` → `POST /api/capture/email` | `X-Capture-Secret` (secreto compartido Worker ↔ app) |

## Qué se guarda (y qué no)

- `PendingExpense`: comercio, monto (centavos), moneda, últimos 4 dígitos, fecha/hora, vías (`sources`),
  estado y categoría sugerida. **Nunca** el texto, asunto ni remitente de un correo.
- Correo que no se entiende: solo `CaptureToken.unparsedCount += 1`.
- Clave: solo su SHA-256 (`tokenHash`) y 6 caracteres para reconocerla (`prefix`).
- Descartadas: se borran a los 30 días (cron de cada hora, `lib/capture/cleanup.ts`).
  Códigos de Gmail: vencen a las 24 h.

## Reglas

- Monto entre 0.01 y 100 000. Comercio ≤ 120. Cuerpo de `/api/capture` ≤ 4 KB; de `/api/capture/email` ≤ 32 KB
  (texto ≤ 20 KB). El Worker rechaza correos de más de 200 KB.
- Límite: 60 por hora por clave y 60 por hora por dirección de correo (ventana fija en la fila `CaptureToken`).
- Dedupe: misma huella (`sha256(userId|monto|comercio normalizado)`) o mismo monto y comercio parecido a ±10 min
  → no se crea otra; se suma la vía a `sources` (Apple Pay + correo de la misma compra = una sola).
- Categoría sugerida: reglas automáticas de la app y, si no, la última categoría con la que se confirmó ese comercio.
- Revocar apaga las dos vías (la clave da 401, el correo 404). Generar otra clave las enciende con la misma dirección.

## Código

- `lib/capture/`: `parse-amount`, `normalize-merchant`, `fingerprint`, `suggest-category`, `token`, `fields`,
  `rate-window`, `service` (núcleo sin Prisma), `email-parser` + `templates/` (bancos), `email-service`, `repo` (Prisma), `cleanup`.
- `features/capture/`: acciones con sesión (clave, confirmar, editar y confirmar, descartar, confirmar todos) y consultas.
- Pruebas: `tests/capture.test.mts`, `tests/capture-email.test.mts` (correos sintéticos), `e2e/12-captura.mjs`.

## Puesta en marcha (la hace el dueño)

1. Migración `prisma/migrations/20261229120000_captura_automatica` con el Session pooler (puerto 5432).
2. Un secreto largo y aleatorio (mín. 32 caracteres), generado en tu computadora y sin pegarlo en ningún chat:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
3. En la app: `npx wrangler secret put CAPTURE_SECRET` (pega el secreto) y publicar.
4. En `workers/email-capture/`: instalar dependencias, `npx wrangler secret put CAPTURE_SECRET` (el mismo valor) y `npx wrangler deploy`.
5. Email Routing en el dominio raíz `inverza.dev`: activar (Cloudflare agrega MX y SPF en la raíz, que no tenía
   correo) y crear la regla **catch-all → Send to a Worker → `inverza-email-capture`**.

## Dominio de correo

Las direcciones son `<alias>@inverza.dev`. Cloudflare solo permite catch-all en el dominio raíz
(*"Catch-all rules are only available for the apex domain."*), por eso no se usa un subdominio.
Cualquier otra dirección de inverza.dev que llegue al Worker se rechaza; si algún día quieres una dirección
real (p. ej. hola@inverza.dev), créale su propia regla: las reglas exactas ganan al catch-all.
