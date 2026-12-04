// Broadcasts: pick an audience, write one Delivery row per person and channel. In-app rows
// are delivered at once; email rows are queued only for people who agreed to receive news
// (PDPA) and the minute job sends them. Over 500 people needs a second owner to approve.
// Mirrors the edge actions bcSave, bcApprove and the audience/deliver helpers.
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import { memberGen } from "./members";
import { clean, isOwner, leadGens, type Role } from "./rules";

export const CHANNELS = ["อีเมล", "LINE", "ในระบบ"] as const;
export const GROUPS = ["ประธานรุ่น", "เจ้าของธุรกิจ", "ผู้บริจาคแคมเปญ"] as const;
export const APPROVAL_OVER = 500;
export type Filter = { gens: number[]; room: number; grp: string };

export async function audience(tx: Tx, tid: string, f: Filter) {
  let list = await tx.member.findMany({ where: { tenantId: tid, status: "ACTIVE", deletedAt: null }, select: { id: true, userId: true, extra: true }, take: 10000 });
  if (f.gens?.length) list = list.filter((m) => f.gens.includes(memberGen(m) ?? -1));
  if (f.room) list = list.filter((m) => Number((m.extra as Record<string, unknown>).room) === f.room);
  if (f.grp === "ประธานรุ่น") { const s = new Set((await tx.adminRole.findMany({ where: { tenantId: tid, role: "UNIT_ADMIN" }, select: { userId: true } })).map((r) => r.userId)); list = list.filter((m) => m.userId && s.has(m.userId)); }
  if (f.grp === "เจ้าของธุรกิจ") { const s = new Set((await tx.business.findMany({ where: { tenantId: tid }, select: { memberId: true } })).map((r) => r.memberId)); list = list.filter((m) => s.has(m.id)); }
  if (f.grp === "ผู้บริจาคแคมเปญ") { const s = new Set((await tx.pledge.findMany({ where: { tenantId: tid }, select: { memberId: true } })).map((r) => r.memberId)); list = list.filter((m) => s.has(m.id)); }
  return list;
}

/** Latest news consent per user (the last record wins). */
async function newsOk(tx: Tx, tid: string, uids: string[]) {
  const ok = new Map<string, boolean>();
  for (let i = 0; i < uids.length; i += 500) {
    const cs = await tx.consentRecord.findMany({ where: { tenantId: tid, kind: "news", userId: { in: uids.slice(i, i + 500) } }, orderBy: { at: "asc" }, select: { userId: true, granted: true } });
    for (const x of cs) ok.set(x.userId, x.granted);
  }
  return ok;
}

export async function deliver(tx: Tx, tid: string, bid: string, channels: string[], recips: { id: string; userId: string | null }[]) {
  const ok = channels.includes("อีเมล") ? await newsOk(tx, tid, recips.map((m) => m.userId).filter(Boolean) as string[]) : new Map();
  const now = new Date();
  const rows = recips.flatMap((m) => channels.map((ch) => {
    const status = ch === "ในระบบ" ? "sent" : ch === "อีเมล" ? (m.userId && ok.get(m.userId) ? "queued" : "skipped") : "queued";
    return { id: newId(), tenantId: tid, broadcastId: bid, memberId: m.id, channel: ch, status, sentAt: status === "sent" ? now : null };
  }));
  for (let i = 0; i < rows.length; i += 500) await tx.delivery.createMany({ data: rows.slice(i, i + 500), skipDuplicates: true });
  return { email: rows.filter((r) => r.channel === "อีเมล" && r.status === "queued").length, skipped: rows.filter((r) => r.status === "skipped").length };
}

export type BcInput = { subject: string; body: string; btn: string; link: string; channels: string[]; gens: number[]; room: number; grp: string; at: string | null; campaignId: string | null };

export async function saveBroadcast(tx: Tx, tid: string, actor: { userId: string; roles: Role[] }, p: BcInput, lineReady: boolean): Promise<{ error: string } | { status: string; n: number; email: number }> {
  const owner = isOwner(actor.roles);
  let gens = p.gens.filter((g) => g > 0);
  if (!owner) { const mine = leadGens(actor.roles); gens = gens.length ? gens.filter((g) => mine.includes(g)) : mine; if (!gens.length) return { error: "ส่งได้เฉพาะรุ่นที่ดูแล" }; }
  const subject = clean(p.subject, 80), body = String(p.body ?? "").replace(/\r/g, "").trim().slice(0, 3000);
  if (!subject || !body) return { error: "ใส่หัวข้อและข้อความ" };
  const channels = p.channels.filter((x) => (CHANNELS as readonly string[]).includes(x));
  if (!channels.length) return { error: "เลือกช่องทาง" };
  if (channels.includes("LINE") && !lineReady) return { error: "ยังไม่ได้เชื่อม LINE OA ของสมาคม เลือกอีเมลหรือในระบบแทน" };
  const link = clean(p.link, 300);
  if (link && !/^https:\/\/\S+$/i.test(link)) return { error: "ลิงก์ปุ่มต้องขึ้นต้นด้วย https://" };
  let at: Date | null = null;
  if (p.at) { at = new Date(p.at + "+07:00"); if (Number.isNaN(at.getTime()) || at < new Date()) return { error: "เวลาส่งต้องเป็นอนาคต" }; }
  const filter: Filter = { gens, room: owner ? p.room || 0 : 0, grp: owner && (GROUPS as readonly string[]).includes(p.grp) ? p.grp : "" };
  const recips = await audience(tx, tid, filter);
  if (!recips.length) return { error: "ไม่มีผู้รับตามเงื่อนไขนี้" };
  const status = recips.length > APPROVAL_OVER ? "approval" : at ? "scheduled" : "sent";
  const bid = newId();
  await tx.broadcast.create({ data: { id: bid, tenantId: tid, subject, body, buttonLabel: clean(p.btn, 40) || null, buttonUrl: link || null, channels, filter, status, scheduledAt: at,
    createdBy: actor.userId, campaignId: p.campaignId || null, recipients: recips.length, sentAt: status === "sent" ? new Date() : null } });
  const d = status === "sent" ? await deliver(tx, tid, bid, channels, recips) : { email: 0 };
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: actor.userId, action: "broadcast." + status, target: bid, diff: { subject, n: recips.length } } });
  return { status, n: recips.length, email: d.email };
}

/** A second owner approves a large broadcast. */
export async function approveBroadcast(tx: Tx, tid: string, userId: string, id: string): Promise<string | null> {
  const b = await tx.broadcast.findFirst({ where: { tenantId: tid, id } });
  if (!b || b.status !== "approval") return "ไม่พบข้อความที่รออนุมัติ";
  if (b.createdBy === userId) return "ต้องให้ผู้ดูแลอีกคนอนุมัติ";
  const recips = await audience(tx, tid, b.filter as Filter);
  const at = b.scheduledAt && b.scheduledAt > new Date() ? b.scheduledAt : null;
  await tx.broadcast.update({ where: { id: b.id }, data: { status: at ? "scheduled" : "sent", approvedBy: userId, sentAt: at ? null : new Date(), recipients: recips.length } });
  if (!at) await deliver(tx, tid, b.id, b.channels, recips);
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: userId, action: "broadcast.approve", target: b.id } });
  return null;
}

export async function broadcastList(tx: Tx, tid: string, userId: string, owner: boolean) {
  const bs = await tx.broadcast.findMany({ where: { tenantId: tid, ...(owner ? {} : { createdBy: userId }) }, orderBy: { createdAt: "desc" }, take: 50 });
  const counts = bs.length ? await tx.delivery.groupBy({ by: ["broadcastId", "channel", "status"], where: { tenantId: tid, broadcastId: { in: bs.map((b) => b.id) } }, _count: { _all: true } }) : [];
  return bs.map((b) => ({ ...b, stats: counts.filter((x) => x.broadcastId === b.id).map((x) => ({ ch: x.channel, st: x.status, n: x._count._all })) }));
}

/** In-app news addressed to this member (latest 3). */
export async function myNews(tx: Tx, tid: string, memberId: string) {
  const ds = await tx.delivery.findMany({ where: { tenantId: tid, memberId, channel: "ในระบบ", status: "sent" }, orderBy: { sentAt: "desc" }, take: 3,
    select: { broadcast: { select: { id: true, subject: true, body: true, buttonLabel: true, buttonUrl: true, sentAt: true } } } });
  return ds.map((d) => d.broadcast);
}
