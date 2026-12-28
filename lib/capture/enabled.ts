/**
 * Interruptor de la captura automática (Apple Pay / correo del banco).
 * En false: no aparece en el menú, el inicio ni Perfil; /por-confirmar y /conectar dan 404
 * y las rutas /api/capture* responden 404. El código y las tablas se conservan.
 */
export const CAPTURE_ENABLED = false;
