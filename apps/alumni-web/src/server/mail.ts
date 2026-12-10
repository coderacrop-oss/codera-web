// Email through the tenant's own provider (Resend or Brevo, set on /admin/settings) or the
// platform's Resend key from env. Broadcast mail is not sent from here: rows go into the
// Delivery queue and the scheduled job of the current system sends them (with unsubscribe links).
import type { Mailer } from "./providers";
import { getMailer, platformMailer } from "./providers";
import { withTenant } from "../lib/db";

// Local tests only: MAIL_OUTBOX names a file that collects mail as JSON lines so a test can read
// a one-time code. Only with the local pglite database, and then nothing goes to a real provider.
const OUTBOX = () => (String(process.env.DATABASE_URL).startsWith("pglite:") && process.env.MAIL_OUTBOX) || "";
/** Platform-level mail (env key or local outbox). Pages that know the tenant use mailReady(). */
export const mailOn = () => !!platformMailer() || !!OUTBOX();
export const outboxOn = () => !!OUTBOX();
export const mailReadyWith = (m: Mailer | null) => !!m || !!OUTBOX();
/** Can this tenant send mail now (its own account, the platform key, or the local outbox)? */
export const mailReady = async (tid: string) => mailReadyWith(await withTenant(tid, (tx) => getMailer(tx, tid)));

type Att = { filename: string; content: string }; // content is base64

/** m: the tenant's mailer from getMailer(); undefined falls back to the platform key. */
export async function sendMail(to: string, subject: string, html: string, attachments?: Att[], m?: Mailer | null): Promise<boolean> {
  const via = m === undefined ? platformMailer() : m;
  if (OUTBOX()) {
    const { appendFile } = await import("node:fs/promises");
    await appendFile(OUTBOX(), JSON.stringify({ to, subject, html, via: via ? `${via.provider}:${via.source}:${via.from}` : "outbox", at: new Date().toISOString() }) + "\n");
    return true;
  }
  if (!via) return false;
  return deliver(via, to, subject, html, attachments).then((r) => r.ok, () => false);
}

/** One message through one provider. Returns the provider's error text so the settings test can show it. */
export async function deliver(via: Mailer, to: string, subject: string, html: string, attachments?: Att[], headers?: Record<string, string>): Promise<{ ok: boolean; error?: string }> {
  if (via.provider === "gmail") return smtp(via, to, subject, html, attachments, headers);
  const r = via.provider === "brevo"
    ? await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": via.key, "content-type": "application/json", accept: "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ sender: sender(via.from), to: [{ email: to }], subject, htmlContent: html, ...(attachments?.length ? { attachment: attachments.map((a) => ({ name: a.filename, content: a.content })) } : {}) }) })
    : await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${via.key}`, "content-type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ from: via.from, to: [to], subject, html, attachments }) });
  if (r.ok) return { ok: true };
  const t = await r.text().catch(() => "");
  let msg = t;
  try { const j = JSON.parse(t); msg = j.message || j.error || t; } catch {}
  return { ok: false, error: `${r.status} ${String(msg).slice(0, 200)}` };
}

// Gmail through SMTP over TLS on port 465 (Supabase edge blocks 25 and 587, so both sides use 465).
// Sign-in is the Gmail address with a 16-letter App Password; Gmail sends from that address only.
// Local smoke tests only (pglite): a plain SMTP stub on 127.0.0.1:SMTP_TEST_PORT.
const TEST_SMTP = () => (String(process.env.DATABASE_URL).startsWith("pglite:") && Number(process.env.SMTP_TEST_PORT)) || 0;
async function smtp(via: Mailer, to: string, subject: string, html: string, attachments?: Att[], headers?: Record<string, string>): Promise<{ ok: boolean; error?: string }> {
  const { createTransport } = await import("nodemailer");
  const t = createTransport({ host: TEST_SMTP() ? "127.0.0.1" : "smtp.gmail.com", port: TEST_SMTP() || 465, secure: !TEST_SMTP(), auth: { user: via.user || sender(via.from).email, pass: via.key },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 });
  try {
    await t.sendMail({ from: via.from, to, subject, html, headers, attachments: attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content, "base64") })) });
    return { ok: true };
  } catch (e) {
    const m = String((e as Error).message || e);
    return { ok: false, error: /535|Username and Password not accepted|Invalid login/i.test(m) ? "Gmail ไม่รับอีเมลหรือ App Password นี้ ตรวจว่าใช้ App Password 16 ตัว ไม่ใช่รหัสผ่านปกติ" : m.slice(0, 200) };
  } finally { t.close(); }
}

/** "Name <a@b.c>" or "a@b.c" into Brevo's { name, email }. */
export function sender(from: string) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1] || m[2], email: m[2].trim() } : { email: from.trim() };
}

export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
