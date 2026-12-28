# Inverza

Aplicación de gestión de finanzas personales construida con Next.js 16, React 19 y TypeScript.

## Descripción

Inverza permite a los usuarios llevar un control completo de su economía personal: registrar transacciones, organizar gastos por categorías, definir metas de ahorro y recibir recordatorios de pagos y vencimientos.

## Funcionalidades principales

- **Autenticación** — registro, inicio de sesión y gestión de sesión
- **Dashboard** — resumen visual del estado financiero
- **Transacciones** — registro de ingresos y gastos
- **Categorías** — clasificación personalizada de movimientos
- **Metas** — seguimiento de objetivos de ahorro
- **Recordatorios** — alertas de pagos y fechas importantes

## Stack tecnológico

- [Next.js 16](https://nextjs.org/) — framework fullstack con App Router
- [React 19](https://react.dev/) — biblioteca de UI
- [TypeScript 5](https://www.typescriptlang.org/) — tipado estático
- [Tailwind CSS 4](https://tailwindcss.com/) — estilos utilitarios
- [Prisma](https://www.prisma.io/) — ORM para base de datos

## Estructura del proyecto

```
app/                    # App Router — rutas y layouts
  (auth)/               # Rutas de autenticación (sin layout de dashboard)
  (dashboard)/          # Rutas protegidas con layout de dashboard
features/               # Lógica de negocio por dominio
  auth/
  dashboard/
  transactions/
  categories/
  goals/
  reminders/
components/             # Componentes React reutilizables
lib/                    # Utilidades e integraciones
  prisma/               # Cliente de Prisma
  auth/                 # Helpers de autenticación
  utils/                # Funciones utilitarias generales
docs/                   # Documentación del proyecto
tests/                  # Tests unitarios e integración
```

## Inicio rápido

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## Captura automática de gastos

Apple Pay (atajo del iPhone) y el correo del banco crean gastos **por confirmar** (`/por-confirmar`);
se configuran en `/conectar`. Detalles, seguridad y puesta en marcha: [docs/CAPTURA.md](docs/CAPTURA.md).

## Notificaciones push

Los avisos usan Web Push con claves VAPID. Variables (sin valores en el repo):

| Variable | Tipo | Dónde |
| --- | --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Pública (base64url, 65 bytes) | `vars` de `wrangler.jsonc`; en local, `.dev.vars` |
| `VAPID_PRIVATE_KEY` | Secreta (base64url, 32 bytes) | `npx wrangler secret put VAPID_PRIVATE_KEY`; en local, `.dev.vars` |
| `VAPID_SUBJECT` | Contacto `mailto:` para los servicios de push | `vars` de `wrangler.jsonc`; en local, `.dev.vars` |

La clave pública se lee en el servidor al pedir la página (no al compilar), así que cambiarla
no requiere recompilar. Sin `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, Perfil muestra "Los avisos todavía no
están disponibles".

Generar el par (una sola vez, Node 22, sin instalar nada):

```bash
node -e "const c=require('crypto');const k=c.generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'});console.log('PUBLICA='+Buffer.concat([Buffer.from([4]),Buffer.from(k.x,'base64url'),Buffer.from(k.y,'base64url')]).toString('base64url'));console.log('PRIVADA='+k.d)"
```

Si se cambian las claves, todas las suscripciones existentes dejan de servir y cada persona debe
volver a activar los avisos.
