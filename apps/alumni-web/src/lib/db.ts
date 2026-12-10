// Database access. Every query for tenant data goes through withTenant(), which opens a
// transaction and sets app.tenant_id first, so Postgres row-level security limits the
// query to that tenant even if the code forgets a where clause.
//
// DATABASE_URL=postgresql://…  production / staging (role app_user, cannot bypass RLS)
// DATABASE_URL=pglite:<dir>     local database in-process for dev and tests (npm run db:local)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient; prismaInit?: Promise<PrismaClient> };
const LOCAL = () => (process.env.DATABASE_URL || "").startsWith("pglite:");

async function create(): Promise<PrismaClient> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (LOCAL()) {
    const { openLocal } = await import("./local-db");
    const pg = await openLocal(url.slice("pglite:".length));
    const { PrismaPGlite } = await import("pglite-prisma-adapter");
    return new PrismaClient({ adapter: new PrismaPGlite(pg) });
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export async function db(): Promise<PrismaClient> {
  if (g.prisma) return g.prisma;
  g.prismaInit ??= create().then((c) => (g.prisma = c));
  return g.prismaInit;
}

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

const ID = /^[a-z0-9][a-z0-9-]{1,39}$/i;

async function scoped<T>(setting: string, value: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const c = await db();
  return c.$transaction(async (tx) => {
    // The local database runs as a superuser, which skips RLS; drop to app_user so tests see real policies.
    if (LOCAL()) await tx.$executeRawUnsafe("set local role app_user");
    await tx.$executeRaw`select set_config(${setting}, ${value}, true)`;
    return fn(tx);
  });
}

/** Run fn with RLS scoped to one tenant. The setting is local to the transaction. */
export function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!ID.test(tenantId)) throw new Error("invalid tenant id");
  return scoped("app.tenant_id", tenantId, fn);
}

/** Run fn as app_user with no tenant set: used only for the platform_* console functions. */
export async function asApp<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const c = await db();
  return c.$transaction(async (tx) => {
    if (LOCAL()) await tx.$executeRawUnsafe("set local role app_user");
    return fn(tx);
  });
}

/** Find the tenant row by its id (= slug for every tenant the platform creates). */
export function tenantIdForSlug(slug: string): Promise<string | null> {
  if (!ID.test(slug)) return Promise.resolve(null);
  return withTenant(slug, async (tx) => (await tx.tenant.findUnique({ where: { id: slug }, select: { id: true } }))?.id ?? null);
}

/** Find the tenant row for a host. RLS only shows the Tenant row whose Domain matches app.host. */
export function tenantIdForHost(host: string): Promise<string | null> {
  return scoped("app.host", host, async (tx) => {
    const d = await tx.domain.findUnique({ where: { host }, select: { tenantId: true } });
    return d?.tenantId ?? null;
  });
}

export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);
