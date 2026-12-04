// Member data for pages: directory search, one profile filtered by who is looking,
// saving your own profile and privacy settings, and the PDPA export and delete.
// Every function takes a transaction from withTenant(), so RLS already limits rows to the tenant.
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import type { Ctx } from "./context";
import { publicUrl } from "./storage";
import { asVis, canSee, clean, CONTACT_KINDS, genOf, isOwner, type Visibility } from "./rules";

export const JOB_ROWS = 3;
export const EDU_ROWS = 3;
type Viewer = Pick<Ctx, "roles" | "gen"> & { memberId: string };
type Json = Record<string, unknown>;
const ex = (m: { extra: unknown }) => (m.extra || {}) as Json;
export const memberGen = (m: { extra: unknown }) => Number(ex(m).gen) || null;
/** Uploaded photo first, then the Google profile picture. */
export const avatarOf = (m: { extra: unknown; avatarKey?: string | null }) => publicUrl(m.avatarKey) || (ex(m).avatar as string) || null;

export type Card = { id: string; name: string; nick: string | null; headline: string | null; city: string | null; gen: number | null; avatar: string | null };

/** Active, listed members matching a name search and an optional cohort. */
export async function searchMembers(tx: Tx, tid: string, q: string, gen: number | null, page = 0): Promise<{ items: Card[]; total: number }> {
  const words = clean(q, 60).split(/\s+/).filter(Boolean).slice(0, 4);
  const where = {
    tenantId: tid, status: "ACTIVE" as const, listed: true, deletedAt: null,
    ...(gen ? { extra: { path: ["gen"], equals: gen } } : {}),
    AND: words.map((w) => ({ OR: ["firstName", "lastName", "nickname", "headline", "city"].map((k) => ({ [k]: { contains: w, mode: "insensitive" as const } })) })),
  };
  const [rows, total] = await Promise.all([
    tx.member.findMany({ where, select: { id: true, firstName: true, lastName: true, nickname: true, headline: true, city: true, extra: true, avatarKey: true }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }], take: 48, skip: page * 48 }),
    tx.member.count({ where }),
  ]);
  return { total, items: rows.map((m) => ({ id: m.id, name: `${m.firstName} ${m.lastName}`, nick: m.nickname, headline: m.headline, city: m.city, gen: memberGen(m), avatar: avatarOf(m) })) };
}

export type Profile = {
  id: string; self: boolean; name: string; nick: string | null; headline: string | null; city: string | null; gen: number | null; avatar: string | null;
  about: string | null; jobs: { company: string; title: string; current: boolean }[]; education: { institution: string; degree: string | null; endYear: number | null }[];
  contacts: { kind: string; value: string }[]; extra: Json; hidden: number;
};

/** One member as the viewer is allowed to see them. Null when not visible at all. */
export async function loadProfile(tx: Tx, tid: string, id: string, viewer: Viewer): Promise<Profile | null> {
  const m = await tx.member.findFirst({ where: { tenantId: tid, id, deletedAt: null }, include: { jobs: { orderBy: { sort: "asc" } }, educations: { orderBy: { sort: "asc" } }, contacts: true } });
  if (!m) return null;
  const self = m.id === viewer.memberId;
  if (!self && m.status !== "ACTIVE") return null;
  const g = memberGen(m);
  const vis = (m.visibility || {}) as Record<string, string>;
  const see = (v: string | undefined) => canSee(v, viewer, g, self);
  if (!self && !m.listed && !isOwner(viewer.roles) && !(g && viewer.roles.some((r) => r.role === "UNIT_ADMIN" && genOf(r.unitId) === g))) return null;
  let hidden = 0;
  const gate = <T,>(v: string | undefined, val: T, empty: T): T => (see(v) ? val : (hidden++, empty));
  const contacts = m.contacts.filter((c) => (see(c.visibility) ? true : (hidden++, false))).map((c) => ({ kind: c.kind, value: c.value }));
  const x = ex(m);
  return {
    id: m.id, self, name: `${m.firstName} ${m.lastName}`, nick: m.nickname, headline: m.headline, city: m.city, gen: g, avatar: avatarOf(m),
    about: gate(vis.about ?? "PUBLIC_MEMBERS", m.about, null),
    jobs: gate(vis.jobs ?? "PUBLIC_MEMBERS", m.jobs.map((j) => ({ company: j.company, title: j.title, current: j.current })), []),
    education: m.educations.map((e) => ({ institution: e.institution, degree: e.degree, endYear: e.endYear })),
    contacts, extra: x, hidden,
  };
}

export type ProfileInput = {
  fn: string; ln: string; nick: string; headline: string; city: string; about: string;
  jobs: { company: string; title: string; current: boolean }[]; contacts: Record<string, string>; extra: Json;
  education: { inst: string; deg: string; end: string }[];
};

/** Save your own profile. Custom fields are already validated against the tenant config. */
export async function saveProfile(tx: Tx, tid: string, member: { id: string; extra: unknown }, userId: string, p: ProfileInput) {
  const keep = ex(member);
  const extra = { ...keep, ...p.extra, gen: keep.gen, sid: keep.sid, method: keep.method, avatar: keep.avatar };
  await tx.member.update({ where: { id: member.id }, data: {
    firstName: clean(p.fn, 60), lastName: clean(p.ln, 60), nickname: clean(p.nick, 40) || null, headline: clean(p.headline, 120) || null,
    city: clean(p.city, 60) || null, about: clean(p.about, 1000) || null, extra: extra as object } });
  await tx.job.deleteMany({ where: { tenantId: tid, memberId: member.id } });
  const jobs = p.jobs.slice(0, 15).map((j, i) => ({ id: newId(), tenantId: tid, memberId: member.id, company: clean(j.company, 80), title: clean(j.title, 80), current: j.current, sort: i })).filter((j) => j.company && j.title);
  if (jobs.length) await tx.job.createMany({ data: jobs });
  await tx.education.deleteMany({ where: { tenantId: tid, memberId: member.id } });
  const edu = p.education.slice(0, 8).map((e, i) => ({ id: newId(), tenantId: tid, memberId: member.id, institution: clean(e.inst, 120), degree: clean(e.deg, 120) || null,
    endYear: /^\d{4}$/.test(e.end.trim()) ? Number(e.end.trim()) : null, sort: i })).filter((e) => e.institution);
  if (edu.length) await tx.education.createMany({ data: edu });
  for (const k of CONTACT_KINDS) {
    const v = clean(p.contacts[k], 120);
    if (v) await tx.contact.upsert({ where: { memberId_kind: { memberId: member.id, kind: k } }, create: { id: newId(), tenantId: tid, memberId: member.id, kind: k, value: v }, update: { value: v } });
    else await tx.contact.deleteMany({ where: { tenantId: tid, memberId: member.id, kind: k } });
  }
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: userId, action: "profile.update", target: "member:" + member.id } });
}

export type PrivacyInput = { listed: boolean; vis: Record<string, string>; contactVis: Record<string, string>; news: boolean; newsLine: boolean };

export async function newsConsent(tx: Tx, tid: string, userId: string) {
  const rows = await tx.consentRecord.findMany({ where: { tenantId: tid, userId, kind: { in: ["news", "news_line"] } }, orderBy: { at: "desc" }, select: { kind: true, granted: true } });
  const last = (k: string) => rows.find((r) => r.kind === k)?.granted ?? false;
  return { news: last("news"), newsLine: last("news_line") };
}

export async function savePrivacy(tx: Tx, tid: string, member: { id: string; visibility: unknown }, userId: string, p: PrivacyInput, ip: string | null) {
  const v = { ...((member.visibility || {}) as Record<string, string>) };
  for (const k of ["about", "jobs", "biz"]) if (p.vis[k]) v[k] = asVis(p.vis[k], "PUBLIC_MEMBERS");
  await tx.member.update({ where: { id: member.id }, data: { visibility: v, listed: p.listed } });
  if (p.vis.biz) await tx.business.updateMany({ where: { tenantId: tid, memberId: member.id }, data: { visibility: v.biz as Visibility } });
  for (const k of CONTACT_KINDS) if (p.contactVis[k]) await tx.contact.updateMany({ where: { tenantId: tid, memberId: member.id, kind: k }, data: { visibility: asVis(p.contactVis[k]) } });
  const now = await newsConsent(tx, tid, userId);
  for (const [kind, want, had] of [["news", p.news, now.news], ["news_line", p.newsLine, now.newsLine]] as const) {
    if (want === had) continue;
    await tx.consentRecord.create({ data: { id: newId(), tenantId: tid, userId, kind, version: "1", granted: want, ip } });
    await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: userId, action: "consent." + (want ? "grant" : "revoke"), target: "user:" + userId, diff: { ch: kind === "news" ? "email" : "line" } } });
  }
}

/** Everything the system holds about you, for the PDPA right of access. */
export async function myData(tx: Tx, tid: string, orgName: string, userId: string, memberId: string | null) {
  const mid = memberId ?? "-";
  const by = { tenantId: tid, memberId: mid };
  const [user, member, contacts, jobs, education, businesses, units, pledges, consents, signup] = await Promise.all([
    tx.user.findUnique({ where: { id: userId }, select: { email: true, status: true, createdAt: true, lastLoginAt: true } }),
    tx.member.findUnique({ where: { id: mid } }),
    tx.contact.findMany({ where: by }), tx.job.findMany({ where: by }), tx.education.findMany({ where: by }), tx.business.findMany({ where: by }),
    tx.memberUnit.findMany({ where: by }),
    tx.pledge.findMany({ where: by, select: { id: true, campaignId: true, kind: true, payerType: true, payerName: true, amount: true, anonymous: true, wantsTaxDeduction: true, createdAt: true } }),
    tx.consentRecord.findMany({ where: { tenantId: tid, userId }, select: { kind: true, version: true, granted: true, at: true } }),
    tx.signupRequest.findMany({ where: { tenantId: tid, userId }, select: { submitted: true, decision: true, decidedAt: true } }),
  ]);
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: userId, action: "pdpa.export", target: "user:" + userId } });
  return { exportedAt: new Date().toISOString(), organisation: orgName, user, member, contacts, jobs, education, businesses, units, pledges, consents, signup };
}

/** Delete your account: wipe profile data, keep donation records the law requires. Same as the edge deleteMe. */
export async function deleteAccount(tx: Tx, tid: string, userId: string, member: { id: string; extra: unknown; avatarKey?: string | null } | null, roles: Ctx["roles"]): Promise<{ error: string } | { files: string[] }> {
  if (roles.some((r) => r.role === "OWNER") && (await tx.adminRole.count({ where: { tenantId: tid, role: "OWNER" } })) <= 1)
    return { error: "คุณเป็นผู้ดูแลสูงสุดคนเดียว ตั้งคนอื่นก่อนลบบัญชี" };
  const files: string[] = [];
  if (member) {
    const mid = member.id;
    if (member.avatarKey) files.push(member.avatarKey);
    const biz = (await tx.business.findMany({ where: { tenantId: tid, memberId: mid }, select: { id: true } })).map((b) => b.id);
    if (biz.length) {
      files.push(...(await tx.businessImage.findMany({ where: { businessId: { in: biz } }, select: { key: true } })).map((i) => i.key));
      await tx.businessImage.deleteMany({ where: { businessId: { in: biz } } });
      await tx.businessMember.deleteMany({ where: { businessId: { in: biz } } });
      await tx.business.deleteMany({ where: { id: { in: biz } } });
    }
    await tx.contact.deleteMany({ where: { memberId: mid } });
    await tx.job.deleteMany({ where: { memberId: mid } });
    await tx.education.deleteMany({ where: { memberId: mid } });
    await tx.businessMember.deleteMany({ where: { memberId: mid } });
    await tx.memberExpertise.deleteMany({ where: { memberId: mid } });
    await tx.member.update({ where: { id: mid }, data: { firstName: "ผู้ใช้", lastName: "ที่ลบบัญชีแล้ว", nickname: null, headline: null, about: null, city: null, avatarKey: null, prefix: null,
      extra: { gen: memberGen(member) }, visibility: {}, listed: false, rosterKey: null, searchText: "", deletedAt: new Date() } });
  }
  await tx.adminRole.deleteMany({ where: { tenantId: tid, userId } });
  await tx.user.update({ where: { id: userId }, data: { status: "DELETED", email: `deleted+${userId}@invalid.local`, authSub: null } });
  await tx.consentRecord.create({ data: { id: newId(), tenantId: tid, userId, kind: "news", version: "account-deleted", granted: false } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: userId, action: "pdpa.delete", target: "user:" + userId, diff: { keptFinancialRecords: true } } });
  return { files };
}
