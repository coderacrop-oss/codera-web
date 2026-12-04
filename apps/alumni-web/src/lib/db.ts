// Database access. Every query for tenant data goes through withTenant(), which opens a
// transaction and sets app.tenant_id first, so Postgres row-level security limits the
// query to that tenant even if the code forgets a where clause.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };

export function prisma(): PrismaClient {
  if (!g.prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  return g.prisma;
}

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

const ID = /^[a-z0-9]{8,40}$/i;

/** Run fn with RLS scoped to one tenant. The setting is local to the transaction. */
export async function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>, db = prisma()): Promise<T> {
  if (!ID.test(tenantId)) throw new Error("invalid tenant id");
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

/** Find the tenant row for a host. RLS only shows the Tenant row whose Domain matches app.host. */
export async function tenantIdForHost(host: string, db = prisma()): Promise<string | null> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.host', ${host}, true)`;
    const d = await tx.domain.findUnique({ where: { host }, select: { tenantId: true } });
    return d?.tenantId ?? null;
  });
}
