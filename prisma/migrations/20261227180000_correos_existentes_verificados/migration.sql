-- Las cuentas creadas antes de la verificación de correo quedan como verificadas.
UPDATE "User" SET "emailVerified" = "createdAt" WHERE "emailVerified" IS NULL;
