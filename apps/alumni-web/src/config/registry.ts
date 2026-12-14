// Runtime lookup of tenant configs. The data comes from tenants.gen.json, which
// `npm run tenant:validate -- --write` builds from tenants/*.json after validating them,
// so the server never loads a config that failed zod.
import data from "./tenants.gen.json";
import type { TenantConfig } from "./schema";

const CONFIGS = data as unknown as TenantConfig[];
const BY_HOST = new Map<string, TenantConfig>();
for (const c of CONFIGS) for (const d of c.domains) BY_HOST.set(d, c);

/** Strip port and lower-case a Host header. */
export function normaliseHost(host: string | null | undefined): string {
  return (host || "").trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

export function tenantForHost(host: string | null | undefined): TenantConfig | null {
  return BY_HOST.get(normaliseHost(host)) ?? null;
}

export function tenantBySlug(slug: string): TenantConfig | null {
  return CONFIGS.find((c) => c.slug === slug) ?? null;
}

export function allTenants(): readonly TenantConfig[] {
  return CONFIGS;
}
