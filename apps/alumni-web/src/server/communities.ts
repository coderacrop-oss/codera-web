// Communities one Google account belongs to. Each community keeps its own account and profile
// (nothing is shared between them); this only lists where the same sign-in already has one.
import { allTenants } from "../config/registry";
import { withTenant } from "../lib/db";

export type MyCommunity = { slug: string; name: string; brand: string; status: string; member: string | null };

export async function myCommunities(sub: string): Promise<MyCommunity[]> {
  const rows = await Promise.all(allTenants().map(async (t): Promise<MyCommunity | null> => {
    const u = await withTenant(t.slug, (tx) => tx.user.findFirst({ where: { tenantId: t.slug, authSub: sub, status: { notIn: ["DELETED"] } },
      select: { status: true, member: { select: { firstName: true, lastName: true } } } })).catch(() => null);
    return u ? { slug: t.slug, name: t.name.th, brand: t.brand.short, status: String(u.status), member: u.member ? `${u.member.firstName} ${u.member.lastName}` : null } : null;
  }));
  return rows.filter((r): r is MyCommunity => r !== null);
}

export const byOrgCode = (code: string) => {
  const c = code.trim().toUpperCase();
  return c ? allTenants().find((t) => t.orgCode === c) ?? null : null;
};
