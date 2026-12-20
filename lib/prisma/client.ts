import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// En un Worker de Cloudflare, una conexión abierta durante una petición no se puede usar en otra
// ("Cannot perform I/O on behalf of a different request"). Por eso, dentro del Worker se crea un
// cliente por petición (guardado según el contexto de esa petición). Fuera del Worker
// (`next dev`, scripts) se usa un solo cliente, como antes.

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const perRequest = new WeakMap<object, PrismaClient>();
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function currentClient(): PrismaClient {
  let ctx: object | undefined;
  try {
    ctx = getCloudflareContext().ctx;
  } catch {
    ctx = undefined; // no estamos dentro del Worker
  }
  if (!ctx) {
    globalForPrisma.prisma ??= createClient();
    return globalForPrisma.prisma;
  }
  let client = perRequest.get(ctx);
  if (!client) {
    client = createClient();
    perRequest.set(ctx, client);
  }
  return client;
}

// El resto del código sigue importando `prisma`; cada uso va al cliente de la petición actual.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = currentClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
