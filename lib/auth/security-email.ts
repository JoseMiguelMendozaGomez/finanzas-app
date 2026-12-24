/** Correo corto de seguridad (cambio de contraseña, bloqueo, cierre de sesiones). */
export function securityEmail(main: string, extra?: string) {
  const when = new Date().toLocaleString("es-PA", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });
  return `
    <div style="font-family:system-ui,sans-serif;max-width:480px;color:#1f1720">
      <p style="font-size:16px;font-weight:600;color:#853a77">Inverza · aviso de seguridad</p>
      <p>${main}</p>
      ${extra ? `<p>${extra}</p>` : ""}
      <p style="color:#7a6b78;font-size:13px">Fecha: ${when} (hora UTC)</p>
      <p style="color:#7a6b78;font-size:13px">Si fuiste tú, no tienes que hacer nada.</p>
    </div>`;
}
