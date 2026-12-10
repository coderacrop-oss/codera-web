"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { deliver, esc, outboxOn, sendMail } from "@/server/mail";
import { encSecret, getMailer, lineCheck, lineToken, saveSecret, type MailProvider } from "@/server/providers";
import { clean } from "@/server/rules";

const go = (q: Record<string, string>, at = ""): never => redirect("/admin/settings?" + new URLSearchParams(q) + at);
async function owner() {
  const c = await requireAdmin("/admin/settings");
  if (!c.owner) redirect("/admin");
  return c;
}
const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[a-z]{2,}$/i;
const KEY = /^[A-Za-z0-9_\-.:]{16,300}$/;

export async function saveMailAction(form: FormData) {
  const c = await owner();
  const pv = String(form.get("provider")), provider: MailProvider = pv === "brevo" ? "brevo" : pv === "gmail" ? "gmail" : "resend";
  const name = clean(form.get("fromName"), 60).replace(/[<>"]/g, ""), addr = clean(form.get("fromEmail"), 120).toLowerCase();
  // Google shows an App Password as four groups of four letters; spaces are not part of it.
  const key = provider === "gmail" ? String(form.get("key") ?? "").replace(/\s+/g, "") : String(form.get("key") ?? "").trim();
  if (!EMAIL.test(addr)) go({ e: "อีเมลผู้ส่งไม่ถูกต้อง", tab: "mail" }, "#mail");
  if (key && provider === "gmail" && !/^[a-z]{16}$/i.test(key)) go({ e: "App Password ของ Gmail ต้องเป็นตัวอักษร 16 ตัว (ไม่ใช่รหัสผ่านปกติของ Gmail)", tab: "mail" }, "#mail");
  if (key && !KEY.test(key)) go({ e: "API key ไม่ถูกรูปแบบ คัดลอกมาให้ครบ ไม่มีช่องว่าง", tab: "mail" }, "#mail");
  await withTenant(c.tid, async (tx) => {
    // An empty key field keeps the key already saved, so the owner can change only the sender.
    const old = key ? null : await getMailer(tx, c.tid);
    if (!key && (old?.source !== "tenant" || old.provider !== provider)) return go({ e: provider === "gmail" ? "ใส่ App Password" : "ใส่ API key", tab: "mail" }, "#mail");
    await saveSecret(tx, c.tid, c.user.id, "mail", { provider, from: name ? `${name} <${addr}>` : addr, key: encSecret(key || old!.key), ...(provider === "gmail" ? { user: addr } : {}) });
  });
  go({ ok: "บันทึกการตั้งค่าอีเมลแล้ว กดส่งอีเมลทดสอบเพื่อเช็กว่าใช้ได้" }, "#mail");
}

export async function testMailAction() {
  const c = await owner();
  const m = await withTenant(c.tid, (tx) => getMailer(tx, c.tid));
  if (!m && !outboxOn()) go({ e: "ยังไม่ได้ตั้งค่าผู้ให้บริการอีเมล" }, "#mail");
  const subject = `[ทดสอบ] อีเมลจากระบบ${c.cfg.brand.short}`;
  const html = `<p>ถ้าคุณได้รับอีเมลนี้ แปลว่าการตั้งค่าส่งอีเมลของ ${esc(c.cfg.name.th)} ใช้ได้แล้ว</p><p style="color:#888;font-size:12px">ส่งผ่าน ${esc(m?.provider || "")} จาก ${esc(m?.from || "")}</p>`;
  const r = outboxOn() ? { ok: await sendMail(c.user.email, subject, html, undefined, m) } : await deliver(m!, c.user.email, subject, html);
  go(r.ok ? { ok: `ส่งอีเมลทดสอบไปที่ ${c.user.email} แล้ว เช็กกล่องจดหมาย (และโฟลเดอร์สแปม)` } : { e: `ส่งไม่สำเร็จ: ${"error" in r ? r.error : ""}`.trim() }, "#mail");
}

export async function removeMailAction() {
  const c = await owner();
  await withTenant(c.tid, (tx) => saveSecret(tx, c.tid, c.user.id, "mail", null));
  go({ ok: "ลบการตั้งค่าอีเมลขององค์กรแล้ว" }, "#mail");
}

export async function saveLineAction(form: FormData) {
  const c = await owner();
  const token = String(form.get("token") ?? "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/=._-]{40,400}$/.test(token)) go({ e: "Channel access token ไม่ถูกรูปแบบ คัดลอกแบบ long-lived มาให้ครบ" }, "#line");
  const chk = await lineCheck(token);
  if (!chk.ok) go({ e: chk.error }, "#line");
  await withTenant(c.tid, (tx) => saveSecret(tx, c.tid, c.user.id, "line", { token: encSecret(token) }));
  go({ ok: lineMsg("บันทึกและเชื่อม", chk as Extract<typeof chk, { ok: true }>) }, "#line");
}

export async function testLineAction() {
  const c = await owner();
  const t = await withTenant(c.tid, (tx) => lineToken(tx, c.tid));
  if (!t) go({ e: "ยังไม่ได้ใส่ Channel access token" }, "#line");
  const chk = await lineCheck(t);
  go(chk.ok ? { ok: lineMsg("เชื่อม", chk) } : { e: chk.error }, "#line");
}

export async function removeLineAction() {
  const c = await owner();
  await withTenant(c.tid, (tx) => saveSecret(tx, c.tid, c.user.id, "line", null));
  go({ ok: "ลบการเชื่อม LINE OA แล้ว" }, "#line");
}

function lineMsg(verb: string, x: { name: string; basicId: string; quota: number | null; used: number }) {
  const q = x.quota === null ? `ส่งไปแล้วเดือนนี้ ${x.used.toLocaleString("th-TH")} ข้อความ (ไม่จำกัดโควตา)` : `โควตาเดือนนี้ใช้ไป ${x.used.toLocaleString("th-TH")} จาก ${x.quota.toLocaleString("th-TH")} ข้อความ`;
  return `${verb} LINE OA “${x.name}” ${x.basicId} แล้ว · ${q}`;
}
