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
export async function deliver(via: Mailer, to: string, subject: string, html: string, attachments?: Att[]): Promise<{ ok: boolean; error?: string }> {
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

/** "Name <a@b.c>" or "a@b.c" into Brevo's { name, email }. */
export function sender(from: string) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1] || m[2], email: m[2].trim() } : { email: from.trim() };
}

export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
