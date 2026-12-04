// Alumni businesses: listing with the owner's visibility rule, your own businesses (up to 5,
// 3 photos each), and team members who confirm before they show. Mirrors the edge actions
// biz, bizSave, bizImg, bizTeamAdd, bizTeamAnswer, bizTeamRemove, bizDelete.
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import type { Ctx } from "./context";
import { avatarOf, memberGen } from "./members";
import { asVis, canSee, clean } from "./rules";
import { publicUrl } from "./storage";

export const MAX_BIZ = 5, MAX_IMG = 3, MAX_TEAM = 20;
type Viewer = Pick<Ctx, "roles" | "gen"> & { memberId: string };

export type BizCard = {
  id: string; name: string; category: string; detail: string; phone: string; website: string; lineOa: string; ownerRole: string;
  owner: { id: string; name: string; gen: number | null; room: number | null; avatar: string | null; headline: string }; imgs: string[]; team: { id: string; memberId: string; name: string; role: string; ok: boolean }[]; mine: boolean;
};

const bizInclude = {
  member: { select: { id: true, firstName: true, lastName: true, headline: true, extra: true, avatarKey: true, status: true, deletedAt: true } },
  images: { orderBy: { sort: "asc" as const }, select: { key: true, sort: true } },
  team: { orderBy: { createdAt: "asc" as const }, select: { id: true, memberId: true, role: true, status: true } },
};

async function teamNames(tx: Tx, tid: string, ids: string[]) {
  const ms = ids.length ? await tx.member.findMany({ where: { tenantId: tid, id: { in: ids }, deletedAt: null }, select: { id: true, firstName: true, lastName: true } }) : [];
  return new Map(ms.map((m) => [m.id, `${m.firstName} ${m.lastName}`]));
}

type Row = Awaited<ReturnType<typeof rows>>[number];
const rows = (tx: Tx, where: object) => tx.business.findMany({ where, include: bizInclude, orderBy: { updatedAt: "desc" }, take: 300 });

function card(b: Row, names: Map<string, string>, viewer: Viewer, showPending: boolean): BizCard {
  const mine = b.memberId === viewer.memberId;
  return {
    id: b.id, name: b.name, category: b.category, detail: b.detail || "", phone: b.phone || "", website: b.website || "", lineOa: b.lineOa || "", ownerRole: b.ownerRole || "",
    owner: { id: b.member.id, name: `${b.member.firstName} ${b.member.lastName}`, gen: memberGen(b.member), room: Number((b.member.extra as Record<string, unknown>)?.room) || null, avatar: avatarOf(b.member), headline: b.member.headline || "" },
    imgs: b.images.map((i) => publicUrl(i.key)!).filter(Boolean), mine,
    team: b.team.filter((t) => t.status === "ACTIVE" || mine || t.memberId === viewer.memberId || showPending)
      .filter((t) => names.has(t.memberId)).map((t) => ({ id: t.id, memberId: t.memberId, name: names.get(t.memberId)!, role: t.role, ok: t.status === "ACTIVE" })),
  };
}

/** Businesses the viewer may see, newest first, with search and category filter. */
export async function listBusinesses(tx: Tx, tid: string, viewer: Viewer, q: string, category: string) {
  const s = clean(q, 60);
  const list = await rows(tx, {
    tenantId: tid, member: { status: "ACTIVE", deletedAt: null },
    ...(category ? { category } : {}),
    ...(s ? { OR: ["name", "detail", "category"].map((k) => ({ [k]: { contains: s, mode: "insensitive" } })) } : {}),
  });
  const visible = list.filter((b) => canSee(b.visibility, viewer, memberGen(b.member), b.memberId === viewer.memberId));
  const names = await teamNames(tx, tid, [...new Set(visible.flatMap((b) => b.team.map((t) => t.memberId)))]);
  const cats = await tx.business.findMany({ where: { tenantId: tid }, select: { category: true }, distinct: ["category"], orderBy: { category: "asc" } });
  return { items: visible.map((b) => card(b, names, viewer, false)), categories: cats.map((c) => c.category) };
}

/** One member's businesses as the viewer may see them (owner rows plus team roles). */
export async function businessesOf(tx: Tx, tid: string, memberId: string, viewer: Viewer) {
  const own = await rows(tx, { tenantId: tid, memberId });
  const teamRows = await tx.businessMember.findMany({ where: { tenantId: tid, memberId, status: "ACTIVE" }, select: { businessId: true, role: true } });
  const other = teamRows.length ? await rows(tx, { tenantId: tid, id: { in: teamRows.map((r) => r.businessId) }, member: { status: "ACTIVE", deletedAt: null } }) : [];
  const ok = (b: Row) => canSee(b.visibility, viewer, memberGen(b.member), b.memberId === viewer.memberId);
  const names = await teamNames(tx, tid, [...new Set([...own, ...other].flatMap((b) => b.team.map((t) => t.memberId)))]);
  return {
    own: own.filter(ok).map((b) => card(b, names, viewer, false)),
    team: other.filter(ok).map((b) => ({ biz: card(b, names, viewer, false), role: teamRows.find((r) => r.businessId === b.id)!.role })),
  };
}

/** Your own businesses with everything needed to edit them. */
export async function myBusinesses(tx: Tx, tid: string, viewer: Viewer) {
  const list = await rows(tx, { tenantId: tid, memberId: viewer.memberId });
  const names = await teamNames(tx, tid, [...new Set(list.flatMap((b) => b.team.map((t) => t.memberId)))]);
  return list.map((b) => ({ ...card(b, names, viewer, true), visibility: b.visibility, slots: Array.from({ length: MAX_IMG }, (_, i) => publicUrl(b.images.find((x) => x.sort === i)?.key) ?? null) }));
}

export async function invitesFor(tx: Tx, tid: string, memberId: string) {
  const inv = await tx.businessMember.findMany({ where: { tenantId: tid, memberId, status: "PENDING" }, select: { id: true, role: true, business: { select: { name: true, member: { select: { firstName: true, lastName: true } } } } } });
  return inv.map((i) => ({ id: i.id, role: i.role, biz: i.business.name, from: `${i.business.member.firstName} ${i.business.member.lastName}` }));
}

export type BizInput = { id?: string; name: string; category: string; detail: string; phone: string; website: string; lineOa: string; visibility: string; ownerRole: string };

export async function saveBusiness(tx: Tx, tid: string, memberId: string, p: BizInput): Promise<{ error: string } | { id: string }> {
  const row = { name: clean(p.name, 80), category: clean(p.category, 40), detail: clean(p.detail, 600) || null, phone: clean(p.phone, 30) || null,
    website: clean(p.website, 200) || null, lineOa: clean(p.lineOa, 60) || null, visibility: asVis(p.visibility, "PUBLIC_MEMBERS"), ownerRole: clean(p.ownerRole, 60) || null };
  if (!row.name || !row.category) return { error: "ใส่ชื่อธุรกิจและหมวด" };
  if (row.website && !/^https:\/\/\S+$/i.test(row.website)) return { error: "เว็บไซต์ต้องขึ้นต้นด้วย https://" };
  if (p.id) {
    const r = await tx.business.updateMany({ where: { tenantId: tid, id: p.id, memberId }, data: row });
    return r.count ? { id: p.id } : { error: "ไม่พบธุรกิจ" };
  }
  if ((await tx.business.count({ where: { tenantId: tid, memberId } })) >= MAX_BIZ) return { error: `เพิ่มได้สูงสุด ${MAX_BIZ} ธุรกิจ` };
  const id = newId();
  await tx.business.create({ data: { id, tenantId: tid, memberId, ...row } });
  return { id };
}

/** Delete your business; returns photo keys to remove from storage. */
export async function deleteBusiness(tx: Tx, tid: string, memberId: string, id: string): Promise<string[]> {
  const b = await tx.business.findFirst({ where: { tenantId: tid, id, memberId }, select: { id: true, images: { select: { key: true } } } });
  if (!b) return [];
  await tx.businessImage.deleteMany({ where: { businessId: b.id } });
  await tx.businessMember.deleteMany({ where: { businessId: b.id } });
  await tx.business.delete({ where: { id: b.id } });
  return b.images.map((i) => i.key);
}

/** Put a photo in slot 0..2; returns the replaced key, or an error. */
export async function setBusinessImage(tx: Tx, tid: string, memberId: string, bizId: string, slot: number, key: string): Promise<{ error: string } | { old: string[] }> {
  const b = await tx.business.findFirst({ where: { tenantId: tid, id: bizId, memberId }, select: { id: true } });
  if (!b) return { error: "ไม่พบธุรกิจ" };
  const s = Math.max(0, Math.min(MAX_IMG - 1, slot));
  const old = await tx.businessImage.findMany({ where: { businessId: b.id, sort: s }, select: { id: true, key: true } });
  if (old.length) await tx.businessImage.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  await tx.businessImage.create({ data: { id: newId(), tenantId: tid, businessId: b.id, key, sort: s } });
  return { old: old.map((o) => o.key) };
}

export async function teamAdd(tx: Tx, tid: string, ownerMemberId: string, bizId: string, memberId: string, role: string): Promise<string | null> {
  const b = await tx.business.findFirst({ where: { tenantId: tid, id: bizId }, select: { id: true, memberId: true } });
  if (!b || b.memberId !== ownerMemberId) return "เฉพาะเจ้าของธุรกิจเพิ่มทีมได้";
  const r = clean(role, 60);
  if (!r) return "ใส่ตำแหน่งในธุรกิจ";
  const m = await tx.member.findFirst({ where: { tenantId: tid, id: memberId, deletedAt: null }, select: { id: true, status: true } });
  if (!m || m.status !== "ACTIVE") return "ไม่พบสมาชิกคนนี้";
  if (m.id === ownerMemberId) return "ตำแหน่งของคุณเองใส่ในช่องตำแหน่งของคุณ";
  const ex = await tx.businessMember.findUnique({ where: { businessId_memberId: { businessId: b.id, memberId: m.id } } });
  if (ex) { await tx.businessMember.update({ where: { id: ex.id }, data: { role: r } }); return null; }
  if ((await tx.businessMember.count({ where: { businessId: b.id } })) >= MAX_TEAM) return `เพิ่มทีมได้สูงสุด ${MAX_TEAM} คน`;
  await tx.businessMember.create({ data: { id: newId(), tenantId: tid, businessId: b.id, memberId: m.id, role: r, status: "PENDING", invitedBy: ownerMemberId } });
  return null;
}

export async function teamAnswer(tx: Tx, tid: string, memberId: string, id: string, ok: boolean) {
  const r = await tx.businessMember.findFirst({ where: { tenantId: tid, id, memberId } });
  if (!r) return "ไม่พบคำเชิญ";
  if (ok) await tx.businessMember.update({ where: { id }, data: { status: "ACTIVE" } });
  else await tx.businessMember.delete({ where: { id } });
  return null;
}

/** The owner removes someone, or a member leaves. */
export async function teamRemove(tx: Tx, tid: string, memberId: string, id: string) {
  const r = await tx.businessMember.findFirst({ where: { tenantId: tid, id }, select: { id: true, memberId: true, business: { select: { memberId: true } } } });
  if (!r || (r.memberId !== memberId && r.business.memberId !== memberId)) return "ไม่พบรายการ";
  await tx.businessMember.delete({ where: { id } });
  return null;
}
