import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/features/auth/schemas";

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
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt", maxAge: REMEMBER_ME_SESSION_SECONDS },
  pages: {
    signIn: "/login",
  },
  providers: [
    ...(isGoogleEnabled()
      ? [
          Google({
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
          rememberMe: credentials?.rememberMe === "true",
        };
      },
    }),
  ],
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
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) session.user.id = token.id as string;
      return session;
    },
  },
}));
