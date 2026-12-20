// Configuración de OpenNext para Cloudflare. Sin caché incremental en R2: las páginas de la app
// son dinámicas (dependen del usuario), así que no hace falta crear un bucket.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
