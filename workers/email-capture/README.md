# Worker de captura por correo

Recibe los correos reenviados a `<alias>@captura.inverza.dev` (Cloudflare Email Routing → regla
catch-all → este Worker), los lee con `postal-mime` y manda a la app solo
`{ alias, from, subject, text (≤20 KB), date }` a `POST /api/capture/email` con el header
`X-Capture-Secret`. La app guarda únicamente comercio, monto, fecha y últimos 4 dígitos.

- Correos de más de 200 KB: se rechazan.
- Un reintento como máximo (red caída o 5xx), timeout de 8 s.
- Los logs solo dicen el código de respuesta: nunca remitente, asunto ni texto.

Despliegue (lo hace el dueño): ver `docs/CAPTURA.md` en la raíz del repo.
