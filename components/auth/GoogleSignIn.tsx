import { googleSignInAction } from "@/features/auth/actions";

// Errores que Auth.js devuelve en /login?error=… cuando falla el inicio con Google.
const ERROR_MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked: "Ese correo ya tiene una cuenta. Entra con tu contraseña.",
  AccessDenied: "Cancelaste el inicio con Google.",
};

/**
 * Botón "Continuar con Google" + separador. Solo se muestra si Google está configurado.
 * En el navegador interno de TikTok, Instagram o Facebook, Google bloquea el inicio de sesión
 * (error 403 disallowed_useragent): ahí se explica y se ofrece el correo.
 */
export default function GoogleSignIn({ error, inAppApp }: { error?: string; inAppApp?: string | null }) {
  const message = error ? (ERROR_MESSAGES[error] ?? "No pudimos entrar con Google. Intenta de nuevo.") : null;
  if (inAppApp) {
    return (
      <p
        role="note"
        className="mb-5 rounded-xl border px-4 py-3 text-sm bg-amber-50 border-amber-100 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-200"
      >
        Google no deja iniciar sesión dentro de {inAppApp}. Usa tu correo aquí abajo, o abre Inverza en Chrome o
        Safari para entrar con Google.
      </p>
    );
  }
  return (
    <div className="mb-5">
      <form action={googleSignInAction}>
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-3 py-3 px-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {/* Logo de Google (colores oficiales) */}
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1z" />
            <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
          </svg>
          Continuar con Google
        </button>
      </form>
      <p className="mt-2 text-xs text-center text-slate-400 dark:text-slate-500">
        Al continuar con Google confirmas que tienes 18 años o más y aceptas los{" "}
        <a href="/terminos" className="underline">Términos</a> y la{" "}
        <a href="/privacidad" className="underline">Política de privacidad</a>.
      </p>
      {message && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
          {message}
        </p>
      )}
      <div className="flex items-center gap-3 mt-5" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        <span className="text-xs text-slate-400 dark:text-slate-500">o con tu correo</span>
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      </div>
    </div>
  );
}
