# Flujo de trabajo (gitflow)

Desde el 2026-12-28 **ninguna función nueva va directo a producción**: primero se prueba en el
Worker de prueba y solo pasa a inverza.dev cuando el dueño lo aprueba.

## Ramas

| Rama | Para qué | Se publica en |
|---|---|---|
| `main` | Lo que está en producción. Solo recibe mezclas desde `develop` (o un `hotfix/*`). | **inverza.dev** (Worker `finanzas-app`) |
| `develop` | Lo que se está probando. Recibe las funciones terminadas. | **Worker de prueba** (`finanzas-app-staging`) |
| `feature/<nombre>` | Una función nueva. Sale de `develop`. | Nada (se prueba en local) |
| `hotfix/<nombre>` | Arreglo urgente de producción. Sale de `main`. | Prueba y luego producción |

Ojo: `finanzas-app.proyectos-jose-mendoza.workers.dev` **no es de prueba**: es la otra dirección
del mismo Worker de producción.

## Función nueva, paso a paso

1. `git checkout develop && git checkout -b feature/<nombre>`
2. Programar. Antes de mezclar, todo en verde en local:
   `npx tsc --noEmit -p .` · `npx eslint app components features lib tests --quiet` · `npm test` ·
   `npx next build` · las pruebas E2E que toquen la función (`e2e/`).
3. Si hay migración: se genera, se muestra el SQL y el dueño la aplica **primero en la base de prueba**.
4. Mezclar en `develop` y publicar en el Worker de prueba:
   `npx opennextjs-cloudflare build && npx opennextjs-cloudflare deploy --env staging`
   → https://finanzas-app-staging.proyectos-jose-mendoza.workers.dev (base de Supabase aparte,
   bucket `inverza-fotos-prueba`, sin tareas programadas, fuera de Google).
5. **El dueño prueba** en la dirección de prueba (celular y escritorio).
6. Solo cuando el dueño dice «pásalo a producción»:
   - el dueño aplica la migración en la base de producción (si hay);
   - `git checkout main && git merge --ff-only develop`;
   - `npx opennextjs-cloudflare build && npx opennextjs-cloudflare deploy`;
   - `git checkout -- AGENTS.md && git push origin main develop`.
7. Se verifica producción (`/api/health` = 200 y la función nueva).

## Arreglo urgente (hotfix)

1. `git checkout main && git checkout -b hotfix/<nombre>`
2. Arreglo mínimo + pruebas en local; si se puede, se prueba en el Worker de prueba.
3. Con OK del dueño: mezclar en `main`, publicar, y mezclar también en `develop` para no perderlo.

## Reglas que no cambian

- Nunca claves en el repo ni en el chat; secretos con `npx wrangler secret put` (los pone el dueño).
- El repo es público: nada de datos ni conteos en los logs de Actions.
- Las funciones a medias se pueden apagar con un interruptor (ej. `lib/capture/enabled.ts`)
  en vez de borrar código.
