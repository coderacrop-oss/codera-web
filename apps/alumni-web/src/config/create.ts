// Pure logic behind `npm run tenant:create`, kept separate so it can be unit tested.
import { checkConfig, type TenantConfig } from "./schema";
import { crossCheck } from "./load";

export type CreateOpts = {
  slug: string;
  name: string;
  orgCode: string;
  ownerEmail: string;
  domains?: string[];
  from?: TenantConfig;        // copy structure (terms, fields, signup…) from an existing tenant
};

export const PLATFORM_DOMAIN = "alumni.codera.app";

/** Build and validate a new tenant config. Returns errors instead of throwing. */
export function buildConfig(o: CreateOpts, existing: TenantConfig[]): { ok: true; config: TenantConfig } | { ok: false; errors: string[] } {
  const base = o.from
    ? structuredClone(o.from)
    : { orgLevels: [{ key: "gen", label: "รุ่น" }], signup: { methods: ["rosterMatch"], approval: "cohortLead" }, fields: [], terms: {} };
  const draft = {
    ...base,
    schemaVersion: 1,
    slug: o.slug,
    name: { th: o.name },
    orgCode: o.orgCode.toUpperCase(),
    ownerEmail: o.ownerEmail,
    domains: [`${o.slug}.${PLATFORM_DOMAIN}`, ...(o.domains || [])],
    brand: { ...((base as Partial<TenantConfig>).brand || {}), short: o.name },
    // A copied tenant's money and test settings never carry over.
    finance: undefined,
    test: undefined,
    line: undefined,
  };
  if (o.from?.features?.donation) (draft as { features?: TenantConfig["features"] }).features = { ...o.from.features, donation: false };
  const r = checkConfig(JSON.parse(JSON.stringify(draft)));
  if (!r.ok) return r;
  if (existing.some((c) => c.slug === o.slug)) return { ok: false, errors: [`slug ${o.slug} already exists`] };
  const cross = crossCheck([...existing, r.config]);
  if (cross.length) return { ok: false, errors: cross };
  return r;
}
