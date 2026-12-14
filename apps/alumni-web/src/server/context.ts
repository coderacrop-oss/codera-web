// The request context: tenant (from the host), the signed-in Google user, and their
// account and member rows in that tenant. Pages call a guard to get what they need.
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { TenantConfig } from "../config/schema";
import { currentTenant, requestHost } from "../lib/tenant";
import { tenantIdForHost, tenantIdForSlug, withTenant } from "../lib/db";
import { tenantForHost } from "../config/registry";
import { currentUser, type AuthUser } from "./auth";
import { genOf, isOwner, leadGens, TERMS_VER, type Role } from "./rules";

export type MemberRow = {
  id: string; firstName: string; lastName: string; nickname: string | null; headline: string | null; about: string | null;
  city: string | null; avatarKey: string | null; status: string; extra: Record<string, unknown>; visibility: Record<string, string>; listed: boolean;
};
export type Ctx = {
  cfg: TenantConfig; tid: string; auth: AuthUser | null;
  user: { id: string; status: string; email: string } | null;
  member: MemberRow | null; roles: Role[]; termsOk: boolean; owner: boolean; gen: number | null; leads: number[];
};

export const tenantDbId = cache(async (): Promise<string> => {
  const cfg = await currentTenant();
  const host = await requestHost();
  // The host's own tenant when it matches the one picked; otherwise the picked one by slug.
  const tid = tenantForHost(host)?.slug === cfg.slug ? await tenantIdForHost(host) : await tenantIdForSlug(cfg.slug);
  if (!tid) notFound();
  return tid;
});

export const getCtx = cache(async (): Promise<Ctx> => {
  const cfg = await currentTenant();
  const tid = await tenantDbId();
  const auth = await currentUser();
  const empty: Ctx = { cfg, tid, auth, user: null, member: null, roles: [], termsOk: false, owner: false, gen: null, leads: [] };
  if (!auth) return empty;
  return withTenant(tid, async (tx) => {
    const user = await tx.user.findFirst({ where: { tenantId: tid, authSub: auth.sub }, select: { id: true, status: true, email: true } });
    if (!user) return empty;
    const [member, roles, terms] = await Promise.all([
      tx.member.findUnique({ where: { userId: user.id }, select: { id: true, firstName: true, lastName: true, nickname: true, headline: true, about: true, city: true, avatarKey: true, status: true, extra: true, visibility: true, listed: true } }),
      tx.adminRole.findMany({ where: { tenantId: tid, userId: user.id }, select: { role: true, unitId: true } }),
      tx.consentRecord.findMany({ where: { tenantId: tid, userId: user.id, version: TERMS_VER, kind: { in: ["terms", "privacy"] }, granted: true }, select: { kind: true } }),
    ]);
    const m = member as unknown as MemberRow | null;
    const g = m ? Number((m.extra || {}).gen) || null : null;
    const rs = roles as Role[];
    return { ...empty, user, member: m, roles: rs, termsOk: new Set(terms.map((t) => t.kind)).size === 2, owner: isOwner(rs), gen: g, leads: leadGens(rs) };
  });
});

/** The tenant's status as set in the Platform Console. */
export const tenantState = cache(async (tid: string) =>
  withTenant(tid, (tx) => tx.tenant.findUnique({ where: { id: tid }, select: { status: true, suspendedReason: true } })));

/** Signed in with Google (any state). A tenant closed in the console sends everyone to /closed. */
export async function requireAuth(next = "/"): Promise<Ctx & { auth: AuthUser }> {
  const c = await getCtx();
  const st = await tenantState(c.tid);
  if (st && (st.status === "SUSPENDED" || st.status === "ARCHIVED")) redirect("/closed");
  if (!c.auth) redirect("/login?next=" + encodeURIComponent(next));
  return c as Ctx & { auth: AuthUser };
}

/** An approved member who accepted the current terms. */
export async function requireMember(next = "/"): Promise<Ctx & { auth: AuthUser; user: NonNullable<Ctx["user"]>; member: MemberRow }> {
  const c = await requireAuth(next);
  if (!c.user || c.user.status === "REJECTED" || c.user.status === "DELETED" || !c.member) redirect("/join");
  if (!c.termsOk) redirect("/accept?next=" + encodeURIComponent(next));
  if (c.user.status !== "ACTIVE") redirect("/pending");
  return c as Ctx & { auth: AuthUser; user: NonNullable<Ctx["user"]>; member: MemberRow };
}

export async function requireAdmin(next = "/admin") {
  const c = await requireMember(next);
  if (!c.owner && !c.leads.length) redirect("/");
  return c;
}

export { genOf };
