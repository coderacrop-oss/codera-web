// Mail and LINE OA keys that an owner enters on /admin/settings. Each tenant can bring its own
// free account (Resend, Brevo, LINE OA free plan). Keys are stored encrypted (AES-GCM) under
// Tenant.config.secrets and only the last 4 characters are ever sent back to the browser.
// The edge function reads the same field with the same key derivation ("secret:" + TAX_KEY).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Tx } from "../lib/db";

export type MailProvider = "gmail" | "resend" | "brevo";
export type Mailer = { provider: MailProvider; key: string; from: string; user?: string; source: "tenant" | "env" };
type Stored = { mail?: { provider: MailProvider; from: string; key: string; user?: string; at?: string }; line?: { token: string; at?: string } };

export const PROVIDERS: Record<MailProvider, { name: string; free: string; signup: string; keyHint: string }> = {
  gmail: { name: "Gmail (SMTP)", free: "ฟรี 500 ฉบับ/วัน · ใช้ Gmail ที่มีอยู่ + App Password", signup: "https://myaccount.google.com/apppasswords", keyHint: "App Password 16 ตัว" },
  resend: { name: "Resend", free: "ฟรี 3,000 ฉบับ/เดือน (วันละไม่เกิน 100) · ต้องยืนยันโดเมน", signup: "https://resend.com/signup", keyHint: "re_..." },
  brevo: { name: "Brevo", free: "ฟรี 300 ฉบับ/วัน · ยืนยันแค่อีเมลผู้ส่งก็ได้", signup: "https://onboarding.brevo.com/account/register", keyHint: "xkeysib-..." },
};

const secretKey = () => createHash("sha256").update("secret:" + (process.env.TAX_KEY || "local-dev-only")).digest();
export function encSecret(v: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", secretKey(), iv);
  return Buffer.concat([iv, c.update(v, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
export function decSecret(s: string | undefined): string {
  if (!s) return "";
  try {
    const b = Buffer.from(s, "base64"), d = createDecipheriv("aes-256-gcm", secretKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(b.length - 16));
    return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString("utf8");
  } catch { return ""; }
}
export const mask = (k: string) => (k ? "••••••••" + k.slice(-4) : "");

async function stored(tx: Tx, tid: string): Promise<{ s: Stored; legacyLine: string }> {
  const t = await tx.tenant.findUnique({ where: { id: tid }, select: { config: true } });
  const cfg = (t?.config || {}) as { secrets?: Stored; line?: { channelToken?: string } };
  return { s: cfg.secrets || {}, legacyLine: cfg.line?.channelToken || "" };
}

const envMailer = (): Mailer | null => process.env.RESEND_API_KEY
  ? { provider: "resend", key: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM || "Alumni <no-reply@coderasolutions.org>", source: "env" } : null;

/** The tenant's own mail account when set, otherwise the platform's (env). */
export async function getMailer(tx: Tx, tid: string): Promise<Mailer | null> {
  const { s } = await stored(tx, tid);
  const key = decSecret(s.mail?.key);
  if (s.mail && key) return { provider: s.mail.provider, key, from: s.mail.from, user: s.mail.user, source: "tenant" };
  return envMailer();
}
export const platformMailer = envMailer;

export async function lineToken(tx: Tx, tid: string): Promise<string> {
  const { s, legacyLine } = await stored(tx, tid);
  return decSecret(s.line?.token) || legacyLine;
}

/** What the settings page may show: provider, sender, masked key, when it was saved. Never a full key. */
export async function settingsView(tx: Tx, tid: string) {
  const { s, legacyLine } = await stored(tx, tid);
  const mk = decSecret(s.mail?.key), lt = decSecret(s.line?.token) || legacyLine, env = envMailer();
  return {
    mail: s.mail && mk ? { provider: s.mail.provider, from: s.mail.from, key: mask(mk), at: s.mail.at || null } : null,
    platformMail: env ? { from: env.from } : null,
    line: lt ? { token: mask(lt), at: s.line?.at || null } : null,
  };
}

/** Writes one part of Tenant.config.secrets through the owner-checked database function. */
export async function saveSecret(tx: Tx, tid: string, userId: string, part: "mail" | "line", value: Record<string, string> | null) {
  await tx.$executeRaw`select tenant_set_secret(${tid}, ${userId}, ${part}, ${value ? JSON.stringify(value) : null}::jsonb)`;
}

// ---------- LINE Messaging API ----------
// Tests point this at a local stub; only honoured with the local database.
const LINE = () => (String(process.env.DATABASE_URL).startsWith("pglite:") && process.env.LINE_API) || "https://api.line.me";

export async function lineCheck(token: string): Promise<{ ok: true; name: string; basicId: string; quota: number | null; used: number } | { ok: false; error: string }> {
  const get = (p: string) => fetch(LINE() + p, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  try {
    const info = await get("/v2/bot/info");
    if (info.status === 401) return { ok: false, error: "LINE ไม่รับ Channel access token นี้ ตรวจว่าคัดลอกครบและยังไม่หมดอายุ" };
    if (!info.ok) return { ok: false, error: `LINE ตอบกลับ ${info.status}` };
    const b = await info.json() as { displayName?: string; basicId?: string };
    const [q, u] = await Promise.all([get("/v2/bot/message/quota").then((r) => r.ok ? r.json() : null), get("/v2/bot/message/quota/consumption").then((r) => r.ok ? r.json() : null)]);
    return { ok: true, name: b.displayName || "", basicId: b.basicId || "", quota: q?.type === "limited" ? Number(q.value) : null, used: Number(u?.totalUsage || 0) };
  } catch { return { ok: false, error: "ติดต่อ LINE ไม่ได้ ลองใหม่อีกครั้ง" }; }
}

/** Sends one text message to everyone who added the OA as a friend (counts once per friend against the quota). */
export async function lineBroadcast(token: string, text: string): Promise<boolean> {
  try {
    const r = await fetch(LINE() + "/v2/bot/message/broadcast", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ type: "text", text: text.slice(0, 5000) }] }), signal: AbortSignal.timeout(10000) });
    return r.ok;
  } catch { return false; }
}
