// Cohort chart, cohort leaders (UNIT_ADMIN on "<tenant>-g<gen>"), invite codes and the
// owner's member admin. Mirrors the edge actions gens, leaders, setLeader, newCode, myCodes,
// members, memberAdmin.
import { randomBytes } from "node:crypto";
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import type { TenantConfig } from "../config/schema";
import { avatarOf, memberGen } from "./members";
import { genOf } from "./rules";

const audit = (tx: Tx, tid: string, actorId: string, action: string, target: string, diff?: object) =>
  tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action, target, diff: diff ?? undefined } });

/** Every cohort with its member count and leaders. */
export async function cohorts(tx: Tx, tid: string) {
  const [units, ms, roles] = await Promise.all([
    tx.orgUnit.findMany({ where: { tenantId: tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } }),
    tx.member.findMany({ where: { tenantId: tid, status: "ACTIVE", deletedAt: null }, select: { id: true, userId: true, firstName: true, lastName: true, extra: true, avatarKey: true } }),
    tx.adminRole.findMany({ where: { tenantId: tid, role: "UNIT_ADMIN" }, select: { userId: true, unitId: true } }),
  ]);
  return units.map((u) => {
    const g = genOf(u.id)!;
    const inGen = ms.filter((m) => memberGen(m) === g);
    const leadIds = new Set(roles.filter((r) => r.unitId === u.id).map((r) => r.userId));
    return { gen: g, count: inGen.length, leaders: inGen.filter((m) => m.userId && leadIds.has(m.userId)).map((m) => ({ id: m.id, name: `${m.firstName} ${m.lastName}`, avatar: avatarOf(m) })) };
  });
}

/** Members of one cohort, leaders first. Owners and the cohort's leaders also see pending members. */
export async function cohortMembers(tx: Tx, tid: string, gen: number, admin: boolean) {
  const [ms, roles] = await Promise.all([
    tx.member.findMany({ where: { tenantId: tid, deletedAt: null, extra: { path: ["gen"], equals: gen }, status: admin ? { in: ["ACTIVE", "PENDING"] } : "ACTIVE", ...(admin ? {} : { listed: true }) },
      select: { id: true, userId: true, firstName: true, lastName: true, nickname: true, headline: true, status: true, extra: true, avatarKey: true }, orderBy: [{ firstName: "asc" }] }),
    tx.adminRole.findMany({ where: { tenantId: tid, role: "UNIT_ADMIN", unitId: `${tid}-g${gen}` }, select: { userId: true } }),
  ]);
  const lead = new Set(roles.map((r) => r.userId));
  return ms.map((m) => ({ id: m.id, name: `${m.firstName} ${m.lastName}`, nick: m.nickname, headline: m.headline, status: m.status, avatar: avatarOf(m), lead: !!m.userId && lead.has(m.userId) }))
    .sort((a, b) => Number(b.lead) - Number(a.lead));
}

/** Owner only: make a member a leader of their own cohort, or remove it. */
export async function setLeader(tx: Tx, tid: string, actorId: string, memberId: string, on: boolean): Promise<string | null> {
  const m = await tx.member.findFirst({ where: { tenantId: tid, id: memberId, deletedAt: null }, select: { userId: true, extra: true, status: true } });
  if (!m?.userId || m.status !== "ACTIVE") return "ไม่พบสมาชิกที่ยืนยันแล้ว";
  const unitId = `${tid}-g${memberGen(m)}`;
  if (on) {
    const ex = await tx.adminRole.findFirst({ where: { tenantId: tid, userId: m.userId, role: "UNIT_ADMIN", unitId } });
    if (!ex) await tx.adminRole.create({ data: { id: newId(), tenantId: tid, userId: m.userId, role: "UNIT_ADMIN", unitId, grantedBy: actorId } });
  } else await tx.adminRole.deleteMany({ where: { tenantId: tid, userId: m.userId, role: "UNIT_ADMIN", unitId } });
  await audit(tx, tid, actorId, on ? "role:grant" : "role:revoke", "user:" + m.userId, { role: "UNIT_ADMIN", unitId });
  return null;
}

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** A one-time code for joining a cohort, valid for the tenant's leaderCode.ttlDays (default 7). */
export async function newInviteCode(tx: Tx, cfg: TenantConfig, tid: string, actorId: string, gen: number) {
  const prefix = cfg.signup.leaderCode?.prefix || cfg.orgCode.slice(0, 2);
  const days = cfg.signup.leaderCode?.ttlDays ?? 7;
  for (let i = 0; i < 5; i++) {
    const code = `${prefix}${gen}-` + Array.from(randomBytes(4), (b) => ALPHA[b % ALPHA.length]).join("");
    if (await tx.inviteCode.findUnique({ where: { tenantId_code: { tenantId: tid, code } } })) continue;
    await tx.inviteCode.create({ data: { code, tenantId: tid, unitId: `${tid}-g${gen}`, createdBy: actorId, expiresAt: new Date(Date.now() + days * 864e5) } });
    await audit(tx, tid, actorId, "invite:create", "code:" + code);
    return { code, days };
  }
  throw new Error("could not create code");
}

export async function myCodes(tx: Tx, tid: string, userId: string) {
  const rows = await tx.inviteCode.findMany({ where: { tenantId: tid, createdBy: userId }, orderBy: { createdAt: "desc" }, take: 20 });
  return rows.map((x) => ({ code: x.code, gen: genOf(x.unitId), used: !!x.usedAt, expired: x.expiresAt < new Date() }));
}

/** Owner's member list with account email and status. */
export async function adminMembers(tx: Tx, tid: string, q: string, status: string) {
  const s = q.trim().slice(0, 60);
  const ms = await tx.member.findMany({
    where: { tenantId: tid, deletedAt: null, status: { not: "ROSTER" }, ...(status ? { status: status as "ACTIVE" } : {}),
      ...(s ? { OR: ["firstName", "lastName", "nickname"].map((k) => ({ [k]: { contains: s, mode: "insensitive" } })) } : {}) },
    select: { id: true, userId: true, firstName: true, lastName: true, status: true, extra: true, createdAt: true, avatarKey: true, user: { select: { email: true } }, jobs: { orderBy: { sort: "asc" }, take: 1, select: { company: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 500,
  });
  const roles = await tx.adminRole.findMany({ where: { tenantId: tid }, select: { userId: true, role: true } });
  return ms.map((m) => ({ id: m.id, name: `${m.firstName} ${m.lastName}`, gen: memberGen(m), status: m.status, email: m.user?.email || "",
    sid: String((m.extra as Record<string, unknown>).sid || ""), room: Number((m.extra as Record<string, unknown>).room) || null, avatar: avatarOf(m), company: m.jobs[0]?.company || "", roles: roles.filter((r) => r.userId === m.userId).map((r) => r.role), at: m.createdAt }));
}

export async function memberAdmin(tx: Tx, tid: string, actor: { userId: string; memberId: string }, memberId: string, op: string, gen?: number): Promise<string | null> {
  const m = await tx.member.findFirst({ where: { tenantId: tid, id: memberId }, select: { id: true, userId: true, extra: true } });
  if (!m) return "ไม่พบสมาชิก";
  if (m.id === actor.memberId) return "แก้บัญชีของตัวเองที่นี่ไม่ได้";
  if (op === "suspend" || op === "activate") {
    const st = op === "suspend" ? "SUSPENDED" : "ACTIVE";
    await tx.member.update({ where: { id: m.id }, data: { status: st } });
    if (m.userId) await tx.user.update({ where: { id: m.userId }, data: { status: st } });
  } else if (op === "setGen") {
    if (!gen || !(await tx.orgUnit.findUnique({ where: { id: `${tid}-g${gen}` }, select: { id: true } }))) return "เลือกรุ่นที่มีในระบบ";
    await tx.member.update({ where: { id: m.id }, data: { extra: { ...((m.extra as object) || {}), gen } } });
    await tx.memberUnit.deleteMany({ where: { memberId: m.id } });
    await tx.memberUnit.create({ data: { memberId: m.id, unitId: `${tid}-g${gen}`, tenantId: tid, primary: true, verified: true } });
    if (m.userId) await tx.adminRole.deleteMany({ where: { tenantId: tid, userId: m.userId, role: "UNIT_ADMIN" } });
  } else if (op === "remove") {
    await tx.member.update({ where: { id: m.id }, data: { status: "SUSPENDED", deletedAt: new Date(), rosterKey: null, listed: false } });
    if (m.userId) {
      await tx.user.update({ where: { id: m.userId }, data: { status: "REJECTED" } });
      await tx.adminRole.deleteMany({ where: { tenantId: tid, userId: m.userId } });
    }
  } else return "คำสั่งไม่ถูกต้อง";
  await audit(tx, tid, actor.userId, "member:" + op, "member:" + m.id, op === "setGen" ? { gen } : undefined);
  return null;
}
