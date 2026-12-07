// Email through Resend. Broadcast mail is not sent from here: rows go into the Delivery
// queue and the scheduled job of the current system sends them (with unsubscribe links).
const KEY = () => process.env.RESEND_API_KEY || "";
const FROM = () => process.env.RESEND_FROM || "Alumni <no-reply@coderasolutions.org>";
// Local tests only: with no Resend key, MAIL_OUTBOX names a file that collects mail as JSON lines
// so a test can read a one-time code. Only with the local pglite database, never with a real key.
const OUTBOX = () => (!KEY() && String(process.env.DATABASE_URL).startsWith("pglite:") && process.env.MAIL_OUTBOX) || "";
export const mailOn = () => !!KEY() || !!OUTBOX();

export async function sendMail(to: string, subject: string, html: string, attachments?: { filename: string; content: string }[]) {
  if (OUTBOX()) { const { appendFile } = await import("node:fs/promises"); await appendFile(OUTBOX(), JSON.stringify({ to, subject, html, at: new Date().toISOString() }) + "\n"); return true; }
  if (!KEY()) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${KEY()}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM(), to: [to], subject, html, attachments }) });
  return r.ok;
}

export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
