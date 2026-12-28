# Respaldo de la base de datos

Cada domingo a las 3:00 a. m. (hora de Panamá), la GitHub Action
`.github/workflows/respaldo.yml`:

1. vuelca el esquema `public` de Supabase (todas las tablas de la app);
2. lo restaura en un Postgres vacío para comprobar que sirve;
3. lo cifra con tu frase (`BACKUP_PASSPHRASE`);
4. lo sube al bucket privado `inverza-respaldos` de Cloudflare R2, en `semanal/AAAA-MM-DD-HHMM.dump.gpg`.

Los respaldos con más de 60 días se borran solos (regla del bucket).

**Sin la frase, los respaldos no se pueden abrir.** Guárdala en tu gestor de
contraseñas, no solo en GitHub.

Las fotos de perfil y de recibos viven en el bucket `inverza-fotos` de R2, no en la base:
este respaldo no las incluye.

## Correrlo a mano

GitHub → pestaña **Actions** → **Respaldo semanal de la base** → **Run workflow**.
Si termina en verde, el respaldo quedó en R2 y la restauración de prueba salió bien.

## Restaurar

Hazlo primero en una base de prueba, nunca encima de la de producción sin pensarlo.

1. Descarga el archivo: panel de Cloudflare → **R2** → `inverza-respaldos` → `semanal/` →
   el más reciente → **Download**.
2. Descífralo (en Git Bash, que ya trae `gpg`):
   ```
   gpg --output respaldo.dump --decrypt AAAA-MM-DD-HHMM.dump.gpg
   ```
   Te pide la frase.
3. Restáuralo en una base vacía. Necesitas el cliente de Postgres de la misma versión que
   Supabase (`pg_restore`). Si da el error "schema public already exists", antes corre
   `drop schema public cascade;` en esa base vacía (nunca en producción) y repite:
   ```
   pg_restore --dbname="URL_DE_LA_BASE_VACIA" --no-owner --no-privileges --exit-on-error respaldo.dump
   ```
4. Borra `respaldo.dump` cuando termines: está sin cifrar.

Para volver a producción desde un respaldo, la idea es crear un proyecto nuevo de
Supabase, restaurar ahí y cambiar `DATABASE_URL` con `npx wrangler secret put DATABASE_URL`.
