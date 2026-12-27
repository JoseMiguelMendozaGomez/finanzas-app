# Reporte de pruebas end-to-end de Inverza

**Fecha:** 27 de diciembre de 2026
**Versión probada:** `main` en 39819fb, compilada con `next build` y servida con `next start` en `http://localhost:8790` (zona del servidor UTC; navegador en America/Panama, `es-PA`).
**Base de datos:** la local de desarrollo (`prisma dev`, localhost), **no** la de producción. No se tocó producción ni Cloudflare, y no se cambió código de la app.
**Herramienta:** Playwright (`playwright-core` ya instalado en el disco) con el Chrome del sistema. No se instaló nada.
**Tamaños de pantalla:** escritorio 1280×800 y móvil 390×844. Algunas pruebas corren solo en escritorio porque no dependen del tamaño: aislamiento, validación en el servidor, PWA, teclado y concurrencia.
**Cuentas:** solo cuentas nuevas `e2e+…@example.test`. Todas se borraron al final con «Eliminar mi cuenta» de Perfil, así que esa función se probó unas 20 veces. Al terminar quedan **0** cuentas de prueba.

Las pruebas están en `e2e/` y los resultados en bruto (JSON) en `e2e/out/`. Las capturas de los fallos están en `e2e/out/capturas/`, y las de todas las pantallas en tema claro y oscuro en `e2e/out/capturas/temas/`.

---

## Los 5 hallazgos más graves

| # | Hallazgo | Sugerencia de arreglo (una línea) |
|---|---|---|
| 1 | **E2E-01**: un monto de 12 dígitos o más (p. ej. `100000000000`) en el formulario normal de gasto/ingreso o de meta tumba la pantalla con «Algo salió mal» (HTTP 500). El formulario lo da por válido. | Poner un máximo en el esquema del servidor, `amountSchema` y `targetAmount` (`.max(9_999_999_999.99, "Monto demasiado grande")`), igual que ya hace importar. |
| 2 | **E2E-02**: un movimiento guardado sin conexión que el servidor rechaza al sincronizar (p. ej. monto 0) **se borra de la cola sin avisar**. El usuario pierde el dato y no se entera. | En `OfflineSyncManager`, si el servidor responde con errores, dejar el pendiente marcado «no se pudo subir» con el motivo en vez de `removeQueuedTransaction`. |
| 3 | **E2E-03**: el servidor no valida que la fecha sea real. Con `no-es-fecha` responde 500 («Algo salió mal»); el año `99999-01-01` lo guarda; importar convierte `2026-02-30` en `2026-03-02` sin avisar. | Validar `date` en los esquemas con una regex `AAAA-MM-DD` más una comprobación de fecha real dentro de un rango razonable (p. ej. 1900–2100), en movimientos, transferencias e importar. |
| 4 | **E2E-04**: sin marcar «Recordarme», la cookie de sesión dura 30 días igual (el token interno vence en 1 día). En una compu compartida el navegador conserva la cookie. | Si no se marca «Recordarme», emitir la cookie de sesión sin `Max-Age`/`Expires` (cookie de sesión del navegador). |
| 5 | **E2E-05**: el recibo se acepta por el tipo que declara el navegador, sin mirar el contenido. Un texto/HTML enviado como `image/png` se guarda y se sirve. El riesgo es bajo porque se sirve con `nosniff`, pero la foto de perfil sí revisa los bytes. | Reusar en `saveReceiptFromForm` la verificación de bytes mágicos `isRealImage` que ya usa la foto de perfil. |

**Críticos: ninguno.** El aislamiento entre usuarios (26 intentos de leer, editar o borrar datos ajenos) y el cuadre de números pasaron completos.

---

## Resumen por módulo

Un «fallo» es una comprobación que no se cumplió en un tamaño de pantalla. El mismo hallazgo puede contar dos veces (escritorio y móvil).

| Módulo | Pasan | Fallan | Notas |
|---|---:|---:|---|
| 1. Auth | 20 | 4 | E2E-04 y E2E-06, cada uno en los dos tamaños |
| 2. Perfil y privacidad | 16 | 0 | |
| 3. Gastos e ingresos | 34 | 0 | Ver E2E-01 en «Montos extremos» |
| 4. Fotos de recibo | 10 | 0 | E2E-05 sale en validación del servidor |
| 5. Reglas automáticas | 10 | 0 | |
| 6. Historial | 12 | 0 | |
| 7. Cola sin conexión | 6 | 2 | E2E-02 |
| 8. Importar CSV | 23 | 0 | E2E-03 (fecha 30 feb) y E2E-15 como observaciones |
| 9. Cuentas y tarjetas | 25 | 0 | Observaciones E2E-11, E2E-12 y E2E-13 |
| 10. Transferencias | 8 | 0 | Observación E2E-14 |
| 11. Presupuestos | 12 | 0 | |
| 12. Metas de ahorro | 14 | 0 | Se descartaron 2 fallos que eran error del test; se rehicieron en «Montos extremos» |
| 13. Recordatorios | 14 | 0 | |
| 14. Dashboard, Resumen y Mapa | 38 | 0 | Se descartaron 2 fallos que eran error del test (supuse que el mapa era por categoría; es por día) |
| 15. Reportes y exportes | 10 | 0 | El CSV y el PDF cuadran con la base |
| 16. Ocultar montos (ojo) | 32 | 0 | Observación E2E-18 |
| 17. Tema claro/oscuro | 46 | 24 | E2E-08: un solo gris de poco contraste repetido en 12 pantallas × 2 tamaños |
| 18. PWA | 4 | 0 | |
| A. Aislamiento entre usuarios | 26 | 0 | |
| B. Cuadre de números | 10 | 0 | |
| C. Zona horaria | 6 | 0 | |
| D. Concurrencia y doble envío | 2 | 0 | Además, el doble clic al guardar se probó en movimientos y metas; observación E2E-16 |
| E. Validación en el servidor | 9 | 4 | E2E-01, E2E-03 (×2) y E2E-05 |
| F. Accesibilidad básica | 16 | 2 | E2E-09 |
| Montos extremos (extra) | 4 | 4 | E2E-01 en gasto y en meta, en los dos tamaños |
| **Total** | **407** | **40** | 447 comprobaciones |

---

## Tabla de hallazgos

Severidad: **Crítico** (fuga de datos o pérdida grave), **Importante** (rompe una función o pierde datos en un caso real), **Menor** (molestia, texto, caso raro o decisión a confirmar).

| ID | Módulo | Severidad | Pasos para reproducir | Esperado vs obtenido | Evidencia |
|---|---|---|---|---|---|
| E2E-01 | Gastos e ingresos / Metas | Importante | 1. En Gasto elige una categoría. 2. Escribe `100000000000` en Monto. 3. Guardar. (Igual en Metas → Meta de `100000000000`.) | **Esperado:** «Monto demasiado grande» junto al campo. **Obtenido:** la pantalla entera pasa a «Algo salió mal» (POST 500, React #441). El formulario lo considera válido porque su patrón no limita la cantidad de dígitos. La columna es `Decimal(12,2)`. Una cuenta con saldo `100000000000` sí da un error normal. | `e2e/out/capturas/montos-extremos-gasto-de-100000000000-escrito-en-el-formulario-normal-mensaj-movil.png`, `…-meta-de-100000000000-…-escritorio.png` |
| E2E-02 | Cola sin conexión | Importante | 1. Quita la red. 2. Guarda sin conexión un gasto de monto `0` y otro de `5`. 3. Vuelve la red. | **Esperado:** el de 5 se sube y el de 0 queda marcado «no se pudo subir» con el motivo. **Obtenido:** el de 5 se sube (una vez) y el de 0 **desaparece sin aviso**: no está en la base ni en la lista. El código lo descarta a propósito («para no bloquear la cola»). | `e2e/out/capturas/offline-si-el-servidor-rechaza-un-pendiente-monto-0-se-avisa-y-no-se-escritorio.png` |
| E2E-03 | Validación en el servidor / Importar | Menor | Enviar la acción de crear movimiento con `date=no-es-fecha`, luego con `date=99999-01-01`, y la de importar con `2026-02-30` (en todos los casos se altera la petición; el selector de fecha no lo permite). | **Esperado:** rechazo con mensaje. **Obtenido:** fecha inválida → 500 «Algo salió mal»; año 99999 → **se guarda**; 30 de febrero → se guarda como 2 de marzo. | `e2e/out/capturas/validacion-servidor-servidor-rechaza-fecha-invalida-escritorio.png`, `…-fecha-ano-99999-escritorio.png` |
| E2E-04 | Auth | Menor | Iniciar sesión **sin** marcar «Recordarme» y revisar la cookie `authjs.session-token`. | **Esperado:** cookie de sesión que muere al cerrar el navegador. **Obtenido:** la cookie vence en 30 días. El token por dentro vence en 1 día, así que la sesión dura hasta 1 día aunque se cierre el navegador. | `e2e/out/capturas/auth-sin-recordarme-la-cookie-no-deberia-durar-30-dias-escritorio.png` |
| E2E-05 | Recibos / Validación en el servidor | Menor | Crear un gasto cuyo campo `receipt` lleve un archivo de texto/HTML declarado como `image/png` (alterando la petición). | **Esperado:** «la foto debe ser JPG, PNG o WebP». **Obtenido:** se guarda y `/api/receipt/<id>` lo sirve como `image/png`, con `X-Content-Type-Options: nosniff`, así que no se ejecuta. Desde la interfaz normal un archivo falso sí se rechaza. | `e2e/out/capturas/validacion-servidor-servidor-recibo-con-tipo-image-png-falso-contenido-de-texto--escritorio.png` |
| E2E-06 | Textos | Menor | Abrir «Olvidé mi contraseña», Metas vacía, Recordatorios vacía, y guardar sin red sin monto. | **Esperado:** tuteo como en el resto de la app. **Obtenido:** voseo en 4 textos: «Ingresá tu correo y te mandamos…» (`app/(auth)/forgot-password/page.tsx:14`), «Creá la primera…» (`GoalsView.tsx:111`), «Creá el primero…» (`RemindersView.tsx:161`), «Completá el monto y la fecha.» (`TransactionView.tsx:224`). | `e2e/out/capturas/auth-olvide-mi-contrasena-el-texto-usa-voseo-ingresa-mezclado-con-escritorio.png`, `e2e/out/capturas/temas/claro-vacia--metas-escritorio.png` |
| E2E-07 | Auth | Menor | Registrarse con un correo que ya existe. | **Esperado (ideal):** mensaje neutro. **Obtenido:** «Ya existe una cuenta…»: confirma qué correos están registrados (enumeración de cuentas). El login y «Olvidé mi contraseña» sí son neutros. | (texto en pantalla, `e2e/out/auth.json`) |
| E2E-08 | Tema claro | Menor | Tema claro, cualquier pantalla. | **Esperado:** texto secundario con contraste ≥ 3:1 (AA pide 4.5:1). **Obtenido:** el gris de textos secundarios (correo en la barra lateral, fechas de filas, «Miembro desde…», ayudas de Importar, etiquetas de Reportes) tiene **2.59:1** sobre blanco. En tema oscuro todo pasa. | `e2e/out/capturas/temas-tema-claro-categorias-sin-texto-ilegible-contraste-3-1--escritorio.png` y `e2e/out/capturas/temas/claro-*.png` |
| E2E-09 | Accesibilidad | Menor | Categorías → «+ Nueva categoría de gasto». | **Esperado:** el campo tiene etiqueta. **Obtenido:** el campo «Nombre de la categoría» solo tiene placeholder, sin `label` ni `aria-label`. | `e2e/out/capturas/accesibilidad-campos-y-botones-con-nombre-accesible-en-categorias-escritorio.png` |
| E2E-10 | Gastos e ingresos | Menor | Pegar una nota de 600 caracteres. | **Esperado:** contador o aviso del máximo de 500. **Obtenido:** se cortan en silencio a 500 caracteres. | `e2e/out/movimientos.json` |
| E2E-11 | Tarjetas | Menor | Tarjeta que debe 100 → pagar 300 desde el banco. | **Esperado:** la tarjeta muestra «Saldo a favor $200». **Obtenido:** «Debes $0.00». El dinero no se pierde: «Tu dinero hoy» sí suma los 200. | `e2e/out/cuentas-sobrepago.json`, `e2e/out/cuentas.json` |
| E2E-12 | Tarjetas | Menor | Tarjeta con límite 500 → registrar un gasto de 600. | **Esperado (a decidir):** aviso «supera tu límite». **Obtenido:** se acepta sin aviso; la tarjeta muestra «Debes $720.55 · Disponible $0.00 de $500.00». | `e2e/out/cuentas.json` |
| E2E-13 | Cuentas / Transferencias | Menor | Transferir o pagar tarjeta por más de lo que tiene la cuenta de origen (9 000 desde una de 250). | **Esperado (a decidir):** aviso de saldo insuficiente. **Obtenido:** se acepta sin aviso y la cuenta queda en negativo (–$8,750.00). Puede ser intencional (sobregiros). | `e2e/out/transferencias.json` |
| E2E-14 | Transferencias | Menor | Cuentas → Transferencias recientes → ✕. | **Esperado:** confirmación, como al borrar movimientos, cuentas, metas y recordatorios. **Obtenido:** se borra al instante, sin confirmar ni poder deshacer. Los saldos sí vuelven bien. | `e2e/out/transferencias.json` |
| E2E-15 | Importar | Menor | Importar un CSV de 1 500 filas. | **Esperado:** aviso antes de importar («máximo 1 000; se tomarán las primeras 1 000» o similar). **Obtenido:** el botón ofrece «Importar 1260 movimientos»; al pulsarlo el servidor rechaza todo con «Máximo 1000…» y no se importa nada. | `e2e/out/importar.json` |
| E2E-16 | Concurrencia | Menor | Abrir el mismo movimiento en 2 pestañas, guardar 11 en una y 22 en la otra. | **Esperado (ideal):** aviso de que cambió. **Obtenido:** gana el último (22) sin aviso. Retirar de una meta desde 2 pestañas a la vez **sí** está protegido (no queda en negativo). | `e2e/out/concurrencia.json` |
| E2E-17 | Metas | Menor | Crear una meta con fecha límite 01/01/2025. | **Esperado (a decidir):** rechazo o etiqueta «vencida». **Obtenido:** se crea y solo dice «Fecha límite: 01 ene 2025», sin marcarla como vencida. | `e2e/out/metas.json` |
| E2E-18 | Ocultar montos | Menor (a confirmar) | Activar el ojo y exportar CSV o PDF. | Los exportes llevan los montos reales (el PDF quita el ojo a propósito, según el código). En **todas** las pantallas los montos sí quedan ocultos, y el ojo persiste al recargar. Falta confirmar si los exportes deben respetar el ojo. | `e2e/out/ocultar-montos.json` |
| E2E-19 | Historial | Menor | Cuenta con 300+ movimientos → Historial. | Carga todo sin paginar: 300 filas en 0.7 s, bien por ahora. Con varios miles el envío desde el servidor crecerá sin límite. | `e2e/out/historial.json` |

---

## Lo que salió bien (resumen)

- **Aislamiento (A):** con dos cuentas, B intentó con los IDs de A editar, borrar y crear sobre movimientos, recibos, cuentas, tarjetas, transferencias, metas, recordatorios, categorías, presupuestos, reglas e importación (cambiando el ID en la petición real al servidor). También probó leer el recibo y la foto de A por URL, todas sus pantallas y su CSV. **Cero fugas.**
- **Cuadre (B):** después de mezclar ingresos, gastos, transferencias y pagos de tarjeta, los saldos de cada cuenta, la deuda de la tarjeta, «Tu dinero hoy», el Dashboard, el Resumen y los Reportes coinciden con el cálculo. El CSV del mes cuadra fila por fila y en suma con la base. El historial completo trae exactamente los mismos movimientos. El PDF muestra los mismos totales (revisado sobre la imagen que lleva dentro).
- **Zona horaria (C):** con el reloj del navegador a las 23:30 del 30 de noviembre (Panamá), la fecha por defecto es el 30; a las 00:30 del 1 de diciembre, el 1. Los movimientos del 30 de noviembre y del 1 de diciembre aparecen en su día en el historial.
- **Doble envío (D):** el doble clic en Guardar crea un solo movimiento y una sola meta.
- **Cola sin conexión:** con dos pestañas abiertas al volver la red, cada pendiente se sube **una sola vez**, y los pendientes sobreviven a recargar la página sin red.
- **Montos:** 0.1 + 0.2 da exactamente 0.30. 999,999,999 se ve bien en móvil. Montos 0, negativos y con muchos decimales se rechazan.
- **Textos peligrosos:** notas y descripciones con emoji, `<b>`, `<img onerror>` y `<script>` se guardan tal cual y se muestran como texto. No se ejecuta nada.
- **PWA:** el manifest es válido, los íconos 192/512/maskable cargan con su tamaño real, el service worker queda activo y la app abre sin conexión y navega entre pantallas.

---

## Lo que NO se pudo probar (y por qué)

1. **Correos reales** (verificación, recuperación de contraseña, recordatorios por correo): no hay correo de prueba en local. Solo se confirmó que «Olvidé mi contraseña» no falla y que su mensaje es neutral, sin prometer de más.
2. **Login con Google:** necesita una cuenta de Google real y el flujo OAuth externo.
3. **Cron de avisos de recordatorios** (`/api/cron/reminder-notifications`): depende del disparador de Cloudflare y del correo.
4. **Comportamiento en Cloudflare Workers / producción** (workerd, límites de tamaño, cachés de borde): por orden expresa no se tocó producción. Todo corrió con `next start` en Node.
5. **Hora del servidor:** el reloj del servidor no se puede adelantar desde el test. Se probó con el reloj del navegador; el «mes actual» del servidor sale de la cookie de zona horaria, que el código ya contempla.
6. **Instalar la PWA de verdad y probar Safari/iPhone:** solo Chrome de escritorio con emulación móvil. No se probó iOS ni la instalación real.
7. **El fallo de foto en producción (Edge, HEIC):** quedó fuera de esta orden. Su arreglo está guardado aparte, sin publicar.
8. **Accesibilidad completa:** solo lo básico (nombres de campos y botones, foco visible, formulario de gasto con teclado y orden de tabulación del login). No se usó un lector de pantalla.
9. **Archivos de recibo enormes enviados directo al servidor:** el navegador siempre reduce la foto antes de enviarla, y el límite del servidor (800 KB) no se forzó con una petición alterada.

---

## Notas de método

- **Errores del propio test, descartados del conteo (4 en total):** supuse que el Mapa de gasto listaba categorías (es un calendario de calor por día), y un selector de metas quedó atrapado en un formulario abierto (el caso se rehízo aparte y pasó).
- **Datos sembrados:** para las listas largas y los «muchos datos» se insertaron 300 a 500 movimientos directo en la base **local**, siempre en la cuenta de prueba de esa corrida.
- **Avisos de red ignorados:** los avisos de consola por `cloudflareinsights.com` (la analítica no existe en local) y los `ERR_INTERNET_DISCONNECTED` durante las pruebas sin red son esperados y no cuentan como fallos.
- **Cómo volver a correr:** `node e2e/01-auth-perfil.mjs` … `node e2e/08-offline.mjs` con la app en `localhost:8790`. `node e2e/99-limpieza.mjs` borra desde la app cualquier cuenta de prueba que quede.
