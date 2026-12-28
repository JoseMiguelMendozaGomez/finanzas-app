-- Aviso de la noche ("¿Gastaste algo hoy?"): encendido por defecto, se apaga en Perfil.
ALTER TABLE "User" ADD COLUMN "pushEvening" BOOLEAN NOT NULL DEFAULT true;
