# Pagos con Paddle

Inverza cobra **$5.99 USD al mes** o **$47.99 USD al año** (33% menos) con **3 días de prueba gratis** (tarjeta al empezar la prueba).
Paddle es el vendedor oficial (Merchant of Record): guarda las tarjetas, cobra, reintenta, cobra
impuestos y paga al dueño. Inverza nunca ve una tarjeta.

## Cómo funciona en la app

| Estado (Paddle) | Qué ve la persona |
|---|---|
| Sin suscripción | `/suscripcion`: pantalla de prueba gratis (no entra al dashboard) |
| `trialing` / `active` | La app completa. **Sin franjas ni recordatorios de cancelar.** |
| `past_due` | La app completa + franja «actualiza tu tarjeta» |
| `canceled` / `paused` | Solo lectura: ve y descarga sus datos; no guarda; sin avisos push. Franja «Reactivar» |
| Fundador (`billingExempt`) o admin | Gratis para siempre |

- La regla está en `lib/billing/rules.ts` (pura, con pruebas) y se aplica en el servidor:
  el layout del dashboard y `writeBlockedMessage()` en cada acción que crea o edita datos.
- Cancelar: Perfil → Suscripción → enlace discreto «Cancelar suscripción» → pantalla «Antes de irte»
  (sus números, motivo opcional, «Seguir con Inverza» como botón principal) → se cancela **al final
  del periodo**. Puede arrepentirse con «Seguir con Inverza».
- Borrar la cuenta cancela en Paddle **ya mismo** (para no cobrarle a una cuenta borrada).
- Plan anual: se elige en `/suscripcion` (empieza marcado el mensual). Si faltan
  `PADDLE_PRICE_ID_ANNUAL` / `PADDLE_PRICE_ID_ANNUAL_NO_TRIAL`, esa pantalla ofrece solo el mensual;
  `/precios` y los textos legales sí lo mencionan siempre, así que **hay que configurarlos antes de
  publicar**.
- Correo antes de cobrar el anual (`lib/billing/charge-notice.ts`): 24–48 h antes del primer cobro y
  6–7 días antes de cada renovación. Sale del cron diario, una vez por cobro. El Worker de prueba no
  tiene cron: allí no sale solo.
- Interruptor: `BILLING_ENABLED`. Sin `"true"`, todo es gratis para todos. Encendido en producción desde el 2026-12-30.

Archivos: `lib/billing/*`, `features/billing/*`, `app/api/paddle/webhook`, `app/suscripcion`,
`app/(dashboard)/perfil/suscripcion`, `components/billing/*`, `app/precios`, `app/reembolsos`.

## Configurar el sandbox de Paddle (lo hace el dueño)

1. **Catálogo → Productos → Nuevo producto**: «Inverza», categoría de impuestos *Standard digital
   goods* (o SaaS).
2. En ese producto, **cuatro precios**:
   - $5.99 USD, cada 1 mes, **con prueba de 3 días** → copia su ID (`pri_...`).
   - $5.99 USD, cada 1 mes, **sin prueba** (para quien vuelve después de cancelar) → copia su ID.
   - $47.99 USD, cada 1 año, **con prueba de 3 días** → `PADDLE_PRICE_ID_ANNUAL`.
   - $47.99 USD, cada 1 año, **sin prueba** → `PADDLE_PRICE_ID_ANNUAL_NO_TRIAL`.
3. **Developer tools → Authentication**:
   - **Client-side token** (empieza con `test_`): es público, se puede pegar en el chat.
   - **API key**: es secreta. Si pide permisos: suscripciones (leer y escribir), transacciones
     (leer), clientes (leer) y sesiones del portal de clientes (escribir).
4. **Developer tools → Notifications → New destination**:
   - URL: `https://finanzas-app-staging.proyectos-jose-mendoza.workers.dev/api/paddle/webhook`
   - Eventos: todos los `subscription.*`.
   - Copia la **secret key** del destino (secreta).
5. **Checkout → Checkout settings → Default payment link**:
   `https://finanzas-app-staging.proyectos-jose-mendoza.workers.dev/suscripcion`
6. Secretos (en tu PowerShell, en la carpeta de finanzas-app):
   ```
   npx wrangler secret put PADDLE_API_KEY --env staging
   npx wrangler secret put PADDLE_WEBHOOK_SECRET --env staging
   ```
7. Los valores públicos (token `test_...` y los cuatro `pri_...`) van en `wrangler.jsonc` → `env.staging.vars`.
8. Tarjeta de prueba del sandbox: `4242 4242 4242 4242`, cualquier fecha futura, CVC `100`.

## Pasar a producción (más adelante)

1. Publicar `/precios`, `/reembolsos` y los términos nuevos en inverza.dev (con `BILLING_ENABLED`
   apagado): Paddle revisa el sitio **antes** de aprobar la cuenta real.
2. `OPERATOR` en `lib/legal.ts` debe coincidir con el nombre con que se registró la cuenta de Paddle.
3. Pedir la aprobación de la cuenta real (live) de Paddle para el dominio inverza.dev.
4. Repetir los pasos 1–6 en la cuenta real (token `live_...`, webhook a
   `https://inverza.dev/api/paddle/webhook`, payment link `https://inverza.dev/suscripcion`) y
   `PADDLE_ENV=production`.
5. La migración `20261230120000_suscripciones` marca a **todas las cuentas existentes** como
   fundadoras (gratis): se lo prometían los términos anteriores.
6. Recién entonces `BILLING_ENABLED=true` en producción.

## Pruebas

- Unitarias: `tests/billing.test.mts` (firma del webhook, traducción de Paddle, reglas de acceso).
- E2E: `e2e/13-pagos.mjs` con un Paddle falso en 127.0.0.1:8791 (ver cabecera del archivo).
