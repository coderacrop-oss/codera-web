// Sign-up, same rules as the edge function's "join": member ID against the tenant rule and
// the hashed roster, or a one-time code from a cohort lead; the first owner by ownerEmail.
import { createHash } from "node:crypto";
import type { TenantConfig } from "../config/schema";
import { newId, withTenant } from "../lib/db";
import type { AuthUser } from "./auth";
import { clean, genOf, memberIdOk } from "./rules";
import { recordTerms } from "./terms";
import { linkMatches, readLink } from "./invite-link";
import { checkSignupOtp } from "./otp";

export type JoinInput = { fn: string; ln: string; method: "memberId" | "leaderCode"; gen?: number; sid?: string; code?: string; link?: string; otp?: string; accept: boolean };
export type JoinResult = { ok: true; status: "ACTIVE" | "PENDING" } | { ok: false; error: string };

export const baseYear = (cfg: TenantConfig) => cfg.orgLevels[0]?.fromEntryYear?.base ?? 2535;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function join(cfg: TenantConfig, tid: string, auth: AuthUser, input: JoinInput, ip: string | null): Promise<JoinResult> {
  const fn = clean(input.fn, 60), ln = clean(input.ln, 60);
  if (!fn || !ln) return { ok: false, error: "ใส่ชื่อและนามสกุล" };
  if (!input.accept) return { ok: false, error: "ต้องยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัวก่อนสมัคร" };
  // A personal link from an admin is its own permission to sign up with a member ID.
  const link = input.link ? readLink(input.link) : null;
  if (input.link && (!link || link.tid !== tid)) return { ok: false, error: "ลิงก์นี้หมดอายุหรือไม่ถูกต้อง ขอลิงก์ใหม่จากผู้ดูแล" };
  const allowed = input.method === "leaderCode" ? ["leaderCode", "invite"] : ["memberId", "rosterMatch"];
  if (!link && !cfg.signup.methods.some((m) => allowed.includes(m))) return { ok: false, error: "องค์กรนี้ไม่ได้เปิดวิธีสมัครนี้" };
  const base = baseYear(cfg);

  return withTenant(tid, async (tx) => {
    const existing = await tx.user.findFirst({ where: { tenantId: tid, authSub: auth.sub } });
    if (existing && existing.status !== "REJECTED") return { ok: false as const, error: "บัญชีนี้สมัครแล้ว" };
    const prevMember = existing ? await tx.member.findUnique({ where: { userId: existing.id } }) : null;

    let gen = 0, status: "ACTIVE" | "PENDING" = "PENDING", method = "", match: "EXACT" | "NONE" = "NONE", sid = "";
    let invite: { code: string; createdBy: string } | null = null;
    if (link) {
      gen = link.gen || Number(input.gen);
      sid = clean(input.sid, 30);
      if (!(gen >= 1 && base + gen <= 2700)) return { ok: false as const, error: "เลือกรุ่น" };
      if (!linkMatches(link, sha(`${tid}:${sid}`))) return { ok: false as const, error: "รหัสไม่ตรงกับลิงก์นี้ ลิงก์ส่วนตัวใช้ได้เฉพาะเจ้าของรหัส" };
      const dup = await tx.member.findFirst({ where: { tenantId: tid, rosterKey: sid, NOT: { id: prevMember?.id ?? "-" } }, select: { id: true } });
      if (dup) return { ok: false as const, error: "รหัสนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล" };
      status = "ACTIVE"; match = "EXACT"; method = "ลิงก์ส่วนตัว";
    } else if (input.method === "leaderCode") {
      const code = clean(input.code, 20).toUpperCase();
      const ic = await tx.inviteCode.findUnique({ where: { tenantId_code: { tenantId: tid, code } } });
      if (!ic || ic.usedBy || ic.expiresAt < new Date()) return { ok: false as const, error: "รหัสนี้ใช้ไม่ได้ หมดอายุ หรือถูกใช้แล้ว" };
      gen = genOf(ic.unitId) || 0; status = "ACTIVE"; match = "EXACT"; method = "รหัสจากผู้นำรุ่น " + code; invite = { code, createdBy: ic.createdBy };
    } else {
      gen = Number(input.gen);
      sid = clean(input.sid, 30);
      if (!(gen >= 1 && base + gen <= 2700)) return { ok: false as const, error: "เลือกรุ่น" };
      if (!memberIdOk(sid, base + gen, cfg.signup.memberId?.rule)) return { ok: false as const, error: "รหัสไม่ตรงกับรุ่นหรือรูปแบบขององค์กร" };
      const dup = await tx.member.findFirst({ where: { tenantId: tid, rosterKey: sid, NOT: { id: prevMember?.id ?? "-" } }, select: { id: true } });
      if (dup) return { ok: false as const, error: "รหัสนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล" };
      const rh = await tx.rosterHash.findUnique({ where: { tenantId_hash: { tenantId: tid, hash: sha(`${tid}:${sid}`) } } });
      if (input.otp) {
        const bad = await checkSignupOtp(tx, cfg, tid, auth.sub, sid, input.otp);
        if (bad) return { ok: false as const, error: bad };
        status = "ACTIVE"; match = "EXACT"; method = "รหัส · ยืนยันอีเมลสถาบัน";
      } else if (rh && (!rh.gen || rh.gen === gen)) { status = "ACTIVE"; match = "EXACT"; method = "รหัส · ตรงรายชื่อ"; }
      else method = "รหัส (รอผู้ดูแลตรวจ)";
    }
    const unitId = `${tid}-g${gen}`;
    if (!(await tx.orgUnit.findUnique({ where: { id: unitId }, select: { id: true } }))) return { ok: false as const, error: "ไม่พบรุ่นนี้ในระบบ" };

    const owners = await tx.adminRole.count({ where: { tenantId: tid, role: "OWNER" } });
    const first = !owners && (!cfg.ownerEmail || cfg.ownerEmail.toLowerCase() === auth.email);
    if (first) { status = "ACTIVE"; method += " · ผู้ดูแลคนแรก"; }

    const now = new Date();
    const uid = existing?.id ?? newId();
    if (existing) await tx.user.update({ where: { id: uid }, data: { status } });
    else await tx.user.create({ data: { id: uid, tenantId: tid, email: auth.email, authSub: auth.sub, status, emailVerifiedAt: now } });

    const extra = { ...((prevMember?.extra as object) || {}), gen, sid, method, avatar: auth.avatar };
    const mId = prevMember?.id ?? newId();
    if (prevMember) await tx.member.update({ where: { id: mId }, data: { firstName: fn, lastName: ln, status, extra, rosterKey: sid || null, deletedAt: null } });
    else await tx.member.create({ data: { id: mId, tenantId: tid, userId: uid, status, rosterKey: sid || null, firstName: fn, lastName: ln, extra } });
    await tx.memberUnit.deleteMany({ where: { memberId: mId } });
    await tx.memberUnit.create({ data: { memberId: mId, unitId, tenantId: tid, primary: true, verified: status === "ACTIVE" } });
    const sr = { tenantId: tid, unitId, match, submitted: { fn, ln, gen, sid, method: link ? "link" : input.otp ? "otp" : input.method }, decision: status === "ACTIVE" ? "approved" : null,
      decidedAt: status === "ACTIVE" ? now : null, decidedBy: status === "ACTIVE" ? (invite?.createdBy || "system") : null, reason: null };
    await tx.signupRequest.upsert({ where: { userId: uid }, create: { id: newId(), userId: uid, ...sr }, update: sr });
    if (invite) await tx.inviteCode.update({ where: { tenantId_code: { tenantId: tid, code: invite.code } }, data: { usedBy: uid, usedAt: now } });
    if (first) await tx.adminRole.create({ data: { id: newId(), tenantId: tid, userId: uid, role: "OWNER", grantedBy: "bootstrap" } });
    await recordTerms(tx, tid, uid, ip, false);
    await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId: uid, action: "signup", target: "user:" + uid, diff: { method: link ? "link" : input.method, gen, status } } });
    return { ok: true as const, status };
  });
}
