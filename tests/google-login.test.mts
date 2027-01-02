import { test } from "node:test";
import assert from "node:assert/strict";
import { Auth, customFetch, type AuthConfig } from "@auth/core";
import { encode } from "@auth/core/jwt";
import { headersWithoutSession } from "@/lib/auth/google-callback";

const ORIGIN = "https://inverza.test";
const SECRET = "x".repeat(32);
const SESSION = "__Secure-authjs.session-token";

/** Auth.js de verdad, con un Google y una base simulados. */
function setup() {
  const users = [{ id: "viejo", email: "viejo@ejemplo.test", emailVerified: null }];
  const accounts: { providerAccountId: string; userId: string }[] = [];
  const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
  const config = {
    secret: SECRET,
    trustHost: true,
    basePath: "/api/auth",
    session: { strategy: "jwt" },
    logger: { error: (e: Error) => assert.fail(e) },
    adapter: {
      getUser: async (id: string) => users.find((u) => u.id === id) ?? null,
      getUserByEmail: async (email: string) => users.find((u) => u.email === email) ?? null,
      getUserByAccount: async (a: { providerAccountId: string }) => {
        const found = accounts.find((x) => x.providerAccountId === a.providerAccountId);
        return users.find((u) => u.id === found?.userId) ?? null;
      },
      createUser: async (u: { email: string }) => {
        const created = { ...u, id: "nuevo", emailVerified: null };
        users.push(created);
        return created;
      },
      linkAccount: async (a: { providerAccountId: string; userId: string }) => void accounts.push(a),
    },
    providers: [
      {
        id: "google", name: "Google", type: "oauth", clientId: "id", clientSecret: "s", checks: ["state"],
        authorization: "https://google.test/auth", token: "https://google.test/token", userinfo: "https://google.test/me",
        allowDangerousEmailAccountLinking: true,
        profile: (p: { sub: string; email: string }) => ({ id: p.sub, email: p.email }),
        [customFetch]: async (url: string | URL | Request) =>
          String(url instanceof Request ? url.url : url).endsWith("/token")
            ? json({ access_token: "t", token_type: "bearer" })
            : json({ sub: "google-nuevo", email: "nuevo@ejemplo.test" }),
      },
    ],
  } as unknown as AuthConfig;
  return { config, users, accounts };
}

/** Entra con el Google de nuevo@ejemplo.test teniendo la cookie de sesión de viejo@ejemplo.test. */
async function loginWithOldSession(clean: (h: Headers) => Headers) {
  const { config, users, accounts } = setup();
  const csrf = await Auth(new Request(`${ORIGIN}/api/auth/csrf`), config);
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const jar = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]);
  const start = await Auth(
    new Request(`${ORIGIN}/api/auth/signin/google`, {
      method: "POST",
      headers: { cookie: jar(csrf).join("; "), "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ csrfToken }),
    }),
    config
  );
  const state = new URL(start.headers.get("location")!).searchParams.get("state");
  const old = await encode({ secret: SECRET, salt: SESSION, token: { sub: "viejo" } });
  const headers = new Headers({ cookie: [...jar(csrf), ...jar(start), `${SESSION}=${old}`].join("; ") });
  const end = await Auth(new Request(`${ORIGIN}/api/auth/callback/google?code=c&state=${state}`, { headers: clean(headers) }), config);
  assert.ok(end.headers.getSetCookie().some((c) => c.startsWith(`${SESSION}=ey`)), "deja una sesión nueva");
  return { users, accounts };
}

test("entrar con otro Google no lo une a la sesión anterior", async () => {
  const { users, accounts } = await loginWithOldSession(headersWithoutSession);
  assert.equal(users.length, 2);
  assert.deepEqual(accounts.map((a) => a.userId), ["nuevo"]);
});

test("sin la limpieza, Auth.js sí los une (si esto cambia, la limpieza ya no hace falta)", async () => {
  const { users, accounts } = await loginWithOldSession((h) => h);
  assert.equal(users.length, 1);
  assert.deepEqual(accounts.map((a) => a.userId), ["viejo"]);
});

test("solo se quita la cookie de sesión", () => {
  const h = new Headers({
    "user-agent": "x",
    cookie: "authjs.session-token=a; __Secure-authjs.session-token.0=b; __Secure-authjs.session-token.1=c; __Secure-authjs.state=d=; inverza-tz=e",
  });
  const out = headersWithoutSession(h);
  assert.equal(out.get("cookie"), "__Secure-authjs.state=d=; inverza-tz=e");
  assert.equal(out.get("user-agent"), "x");
  assert.equal(headersWithoutSession(new Headers({ cookie: "authjs.session-token=a" })).get("cookie"), null);
});
