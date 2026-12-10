// Email one-time code for the newest cohorts, who are not in the imported roster yet but still
// have a school mailbox: {memberId}@<domain> from signup.memberId.recentVerify ("otp:{id}@domain").
// Same rules and the same OtpChallenge rows as the edge function's otpSend / join(otp).
import { createHash, randomInt } from "node:crypto";
import type { TenantConfig } from "../config/schema";
import { newId, type Tx } from "../lib/db";
import { esc, mailOn, sendMail } from "./mail";
import { getMailer } from "./providers";
import { clean, memberIdOk } from "./rules";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const TTL = 10 * 60e3, PER_WINDOW = 3, MAX_TRIES = 5;

/** Mail domain and the first entry year that may verify by email, or null when the org has not turned it on. */
export function otpRule(cfg: TenantConfig, mailReady: boolean = mailOn()) {
  const m = cfg.signup.memberId, v = m?.recentVerify || "";
  const domain = /^otp:\{id\}@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(v)?.[1]?.toLowerCase();
  if (!domain || !mailReady || cfg.auth?.emailOtp === false || !cfg.signup.methods.some((x) => x === "memberId" || x === "rosterMatch")) return null;
  return { domain, from: m?.recentFromEntryYear ?? 0 };
}
export const otpEmail = (sid: string, domain: string) => `${sid}@${domain}`.toLowerCase();
export const maskEmail = (e: string) => e.replace(/^(.{3}).*(@.*)$/, "$1•••••$2");

export async function sendSignupOtp(tx: Tx, cfg: TenantConfig, tid: string, sub: string, base: number, gen: number, sidRaw: string, ip: string | null): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const mailer = await getMailer(tx, tid);
  const r = otpRule(cfg, mailer !== null || mailOn());
  if (!r) return { ok: false, error: "องค์กรนี้ยังไม่เปิดยืนยันทางอีเมล" };
  const sid = clean(sidRaw, 30);
  if (!(gen >= 1 && base + gen <= 2700)) return { ok: false, error: "เลือกรุ่น" };
  if (!memberIdOk(sid, base + gen, cfg.signup.memberId?.rule)) return { ok: false, error: "รหัสไม่ตรงกับรุ่นหรือรูปแบบขององค์กร" };
  if (base + gen < r.from) return { ok: false, error: `ยืนยันทางอีเมลได้เฉพาะคนที่เข้าตั้งแต่ปี ${r.from} ใช้รหัสจากผู้นำรุ่นแทน` };
  const email = otpEmail(sid, r.domain);
  const recent = await tx.otpChallenge.count({ where: { tenantId: tid, email, purpose: "SIGNUP", createdAt: { gte: new Date(Date.now() - TTL) } } });
  if (recent >= PER_WINDOW) return { ok: false, error: "ขอรหัสบ่อยเกินไป รอ 10 นาทีแล้วลองใหม่" };
  const code = String(randomInt(0, 1e6)).padStart(6, "0"), id = newId();
  await tx.otpChallenge.create({ data: { id, tenantId: tid, email, purpose: "SIGNUP", codeHash: sha(`${id}:${code}:${sub}`), expiresAt: new Date(Date.now() + TTL), ip } });
  const sent = await sendMail(email, `รหัสยืนยัน ${cfg.brand.short}: ${code}`,
    `<p>รหัสยืนยันตัวตนสำหรับสมัครสมาชิก ${esc(cfg.name.th)} คือ</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>ใช้ได้ 10 นาที ถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร</p>`, undefined, mailer);
  if (!sent) return { ok: false, error: "ส่งอีเมลไม่สำเร็จ ลองใหม่อีกครั้ง" };
  return { ok: true, to: maskEmail(email) };
}

/** Checks the newest unused code for this member ID. Wrong guesses count; five and the code is spent. */
export async function checkSignupOtp(tx: Tx, cfg: TenantConfig, tid: string, sub: string, sid: string, code: string): Promise<string | null> {
  const r = otpRule(cfg, true); // checking a code that was already sent needs no mail account
  if (!r) return "องค์กรนี้ยังไม่เปิดยืนยันทางอีเมล";
  const ch = await tx.otpChallenge.findFirst({ where: { tenantId: tid, email: otpEmail(sid, r.domain), purpose: "SIGNUP", usedAt: null, expiresAt: { gte: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!ch || ch.attempts >= MAX_TRIES) return "รหัสยืนยันหมดอายุหรือใช้ผิดเกิน 5 ครั้ง กดขอรหัสใหม่";
  if (ch.codeHash !== sha(`${ch.id}:${clean(code, 6)}:${sub}`)) {
    await tx.otpChallenge.update({ where: { id: ch.id }, data: { attempts: { increment: 1 } } });
    return `รหัสยืนยันไม่ถูกต้อง (เหลือ ${MAX_TRIES - ch.attempts - 1} ครั้ง)`;
  }
  await tx.otpChallenge.update({ where: { id: ch.id }, data: { usedAt: new Date() } });
  return null;
}
