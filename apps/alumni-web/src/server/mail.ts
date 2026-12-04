// Email through Resend. Broadcast mail is not sent from here: rows go into the Delivery
// queue and the scheduled job of the current system sends them (with unsubscribe links).
const KEY = () => process.env.RESEND_API_KEY || "";
const FROM = () => process.env.RESEND_FROM || "Alumni <no-reply@coderasolutions.org>";
export const mailOn = () => !!KEY();

export async function sendMail(to: string, subject: string, html: string, attachments?: { filename: string; content: string }[]) {
  if (!KEY()) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${KEY()}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM(), to: [to], subject, html, attachments }) });
  return r.ok;
}

export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
