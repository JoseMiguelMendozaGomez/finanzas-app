import NextAuth from "next-auth";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/features/auth/schemas";
import { sendEmail } from "@/lib/email/send";
import { securityEmail } from "@/lib/auth/security-email";
import { cookies } from "next/headers";
import { cleanRef, REF_COOKIE } from "@/lib/analytics";
import { hasBrowserSession } from "@/lib/auth/browser-session";
import { allowRequest } from "@/lib/security/rate-limit";
import { TooManyLogins } from "@/lib/auth/limits";
import { alertIfNewDevice } from "@/lib/auth/new-device";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const SHORT_SESSION_SECONDS = 60 * 60 * 24; // 1 día (sesión normal)
const REMEMBER_ME_SESSION_SECONDS = 60 * 60 * 24 * 30; // 30 días ("Recordarme")

/**
 * "Entrar con Google" se activa solo si están AUTH_GOOGLE_ID y AUTH_GOOGLE_SECRET.
 * Se lee en cada llamada (no al cargar el módulo): en el Worker las variables
 * llegan con la petición.
 */
export function isGoogleEnabled() {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

// Configuración perezosa (una función): así la lista de proveedores se arma con
// las variables de entorno de la petición actual.
const nextAuth = NextAuth(() => ({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt", maxAge: REMEMBER_ME_SESSION_SECONDS },
  pages: {
    signIn: "/login",
  },
  providers: [
    ...(isGoogleEnabled()
      ? [
          Google({
            // Que Google pregunte siempre con qué cuenta entrar. Sin esto, si el navegador tiene una
            // sola cuenta de Google, entra con ella sin preguntar y no hay forma de cambiarla.
            authorization: { params: { prompt: "select_account" } },
            // Si ya existe una cuenta con ese correo (creada con contraseña), se une a
            // ella en vez de dar error. Es seguro con Google porque Google confirma
            // que el correo es de quien entra.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    Credentials({
      credentials: {
        email: {},
        password: {},
        rememberMe: {},
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        // Límite por IP (aquí y no en loginAction: así también cubre la ruta interna de Auth.js).
        if (!(await allowRequest("AUTH_LIMITER", "entrar"))) throw new TooManyLogins();

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user?.hashedPassword) return null;

        if (user.lockedUntil && user.lockedUntil > new Date()) {
          return null;
        }

        const isValid = await verifyPassword(
          parsed.data.password,
          user.hashedPassword
        );

        if (!isValid) {
          const attempts = user.failedLoginAttempts + 1;
          const lockingOut = attempts >= MAX_FAILED_ATTEMPTS;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: lockingOut ? 0 : attempts,
              lockedUntil: lockingOut
                ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
                : null,
            },
          });
          if (lockingOut) {
            // Aviso al dueño: si no fue él, sabe que alguien está probando su contraseña.
            await sendEmail({
              to: user.email,
              subject: "Bloqueamos tu cuenta por intentos fallidos — Inverza",
              html: securityEmail(
                `Alguien intentó entrar a tu cuenta de Inverza con una contraseña incorrecta ${MAX_FAILED_ATTEMPTS} veces seguidas. Por seguridad, la bloqueamos durante ${LOCKOUT_MINUTES} minutos.`,
                "Si no fuiste tú, te recomendamos cambiar tu contraseña cuando vuelvas a entrar."
              ),
            }).catch(() => {});
          }
          return null;
        }

        if (user.failedLoginAttempts > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: 0, lockedUntil: null },
          });
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          sessionVersion: user.sessionVersion,
          rememberMe: credentials?.rememberMe === "true",
        };
      },
    }),
  ],
  events: {
    // Cuenta nueva con Google: aceptó los términos con el aviso junto al botón.
    async createUser({ user }) {
      if (!user.id) return;
      let signupSource: string | null = null;
      try {
        signupSource = cleanRef((await cookies()).get(REF_COOKIE)?.value);
      } catch {
        // fuera de una petición no hay cookies
      }
      // Google ya verificó el correo.
      await prisma.user.update({ where: { id: user.id }, data: { termsAcceptedAt: new Date(), signupSource, emailVerified: new Date() } });
    },
  },
  callbacks: {
    async jwt({ token, user, account }) {
      // "exp" solo se calcula al iniciar sesión (cuando "user" viene de
      // authorize()), no en cada request — si no, una sesión "de 1 día"
      // nunca vencería mientras el usuario siga activo, porque cada
      // request la extendería otras 24h desde ese momento.
      if (user) {
        token.id = user.id;
        // Con Google no hay casilla "Recordarme": se usa la sesión larga.
        const rememberMe =
          account?.provider === "google" ||
          ("rememberMe" in user && Boolean(user.rememberMe));
        token.rememberMe = rememberMe;

        const maxAgeSeconds = rememberMe
          ? REMEMBER_ME_SESSION_SECONDS
          : SHORT_SESSION_SECONDS;
        token.exp = Math.floor(Date.now() / 1000) + maxAgeSeconds;
        // Con Google, "user" viene de la base (adapter) y también trae sessionVersion.
        token.sv = "sessionVersion" in user ? Number(user.sessionVersion) || 0 : 0;
        // Aviso por correo si entra desde un navegador que la cuenta no había usado.
        if (user.id) await alertIfNewDevice(user.id);
        return token;
      }

      // En cada visita: la sesión vale solo si su versión sigue siendo la de la cuenta.
      // Cerrar sesión en todos los dispositivos o cambiar la contraseña sube la versión.
      // (Sesiones anteriores a este cambio no traen "sv" y cuentan como 0.)
      // Sesión sin "Recordarme": termina al cerrar el navegador.
      if (token.rememberMe === false && !(await hasBrowserSession())) return null;

      if (token.id) {
        const current = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { sessionVersion: true },
        });
        if (!current || current.sessionVersion !== (Number(token.sv) || 0)) return null;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) session.user.id = token.id as string;
      return session;
    },
  },
}));

export const { handlers, signIn, signOut } = nextAuth;

/**
 * Sesión actual. Con cache(), el layout y la página de una misma visita comparten una sola
 * lectura (cada lectura consulta la base para validar la sesión).
 */
export const auth = cache(() => nextAuth.auth());
