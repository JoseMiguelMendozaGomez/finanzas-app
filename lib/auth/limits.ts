import { CredentialsSignin } from "next-auth";

/** Código que lleva el error cuando una IP supera el límite de intentos de entrar. */
export const TOO_MANY_LOGINS_CODE = "demasiados_intentos";

export class TooManyLogins extends CredentialsSignin {
  code = TOO_MANY_LOGINS_CODE;
}
