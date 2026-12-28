/**
 * Correo corto de seguridad (cambio de contraseña, bloqueo, cierre de sesiones, nuevo inicio de sesión).
 * `timeZone`: zona de la persona, si se conoce; si no, la hora va en UTC.
 */
export function securityEmail(main: string, extra?: string, timeZone?: string) {
  const when = new Date().toLocaleString("es-PA", { dateStyle: "long", timeStyle: "short", timeZone: timeZone ?? "UTC" });
  return `
    <div style="font-family:system-ui,sans-serif;max-width:480px;color:#1f1720">
      <p style="font-size:16px;font-weight:600;color:#853a77">Aviso de seguridad</p>
      <p>${main}</p>
      ${extra ? `<p>${extra}</p>` : ""}
      <p style="color:#7a6b78;font-size:13px">Fecha: ${when} (${timeZone ? `tu hora` : "hora UTC"})</p>
      <p style="color:#7a6b78;font-size:13px">Si fuiste tú, no tienes que hacer nada.</p>
    </div>`;
}
