import type { TenantConfig, Terms } from "./schema";

const BASE: Required<Terms> = {
  member: "สมาชิก", members: "ทำเนียบสมาชิก", alumni: "ศิษย์เก่า", cohort: "รุ่น",
  room: "ห้อง", cohortLead: "ประธานรุ่น", business: "ธุรกิจ", donate: "บริจาค",
};

/** Resolve a UI word for this tenant, falling back to the platform default. */
export function term(cfg: Pick<TenantConfig, "terms"> | null | undefined, k: keyof Terms): string {
  return cfg?.terms?.[k] || BASE[k];
}

/** All words for this tenant, for passing to client components. */
export function allTerms(cfg: Pick<TenantConfig, "terms"> | null | undefined): Required<Terms> {
  return { ...BASE, ...(cfg?.terms || {}) } as Required<Terms>;
}
