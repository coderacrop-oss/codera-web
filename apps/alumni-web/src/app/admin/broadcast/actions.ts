"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { approveBroadcast, saveBroadcast } from "@/server/broadcast";
import { esc, mailReadyWith, sendMail } from "@/server/mail";
import { getMailer, lineToken } from "@/server/providers";
import { clean } from "@/server/rules";

const go = (q: Record<string, string>): never => redirect("/admin/broadcast?" + new URLSearchParams(q.e ? { ...q, new: "1" } : q));

export async function lineReady(tid: string) {
  return withTenant(tid, async (tx) => {
    const [t, line, mailer] = await Promise.all([tx.tenant.findUnique({ where: { id: tid }, select: { status: true } }), lineToken(tx, tid), getMailer(tx, tid)]);
    return { line: !!line, mail: mailReadyWith(mailer), readonly: t?.status === "SUSPENDED_READONLY" };
  });
}

export async function sendBroadcastAction(form: FormData) {
  const c = await requireAdmin("/admin/broadcast");
  if (!c.cfg.features.broadcast) redirect("/admin");
  const g = (k: string) => String(form.get(k) ?? "");
  if (form.get("test") === "1") {
    const mailer = await withTenant(c.tid, (tx) => getMailer(tx, c.tid));
    if (!mailReadyWith(mailer)) go({ e: "ยังไม่ได้ตั้งค่าการส่งอีเมล ไปที่ ตั้งค่าการส่ง" });
    const ok = await sendMail(c.user.email, "[ทดสอบ] " + clean(g("subject"), 80), `<p>${esc(g("body").slice(0, 3000)).replace(/\n/g, "<br>")}</p>`, undefined, mailer);
    go(ok ? { ok: `ส่งอีเมลทดสอบไปที่ ${c.user.email} แล้ว` } : { e: "ส่งอีเมลทดสอบไม่สำเร็จ" });
  }
  const st = await lineReady(c.tid);
  if (st.readonly) go({ e: "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว" });
  const r = await withTenant(c.tid, (tx) => saveBroadcast(tx, c.tid, { userId: c.user.id, roles: c.roles }, {
    subject: g("subject"), body: g("body"), btn: g("btn"), link: g("link"), channels: form.getAll("ch").map(String),
    gens: form.getAll("gen").map(Number).filter(Boolean), room: Number(g("room")) || 0, grp: g("grp"), at: g("when") === "at" && g("at") ? g("at") : null, campaignId: g("campaignId") || null,
  }, st.line));
  if ("error" in r) go({ e: r.error });
  const ok = r as { status: string; n: number; email: number };
  go({ ok: ok.status === "approval" ? `ผู้รับ ${ok.n} คน เกิน 500 คน รอผู้ดูแลอีกคนอนุมัติก่อนส่ง` : ok.status === "scheduled" ? `ตั้งเวลาส่งถึง ${ok.n} คนแล้ว`
    : `ส่งถึง ${ok.n} คนแล้ว${ok.email ? ` อีเมล ${ok.email} ฉบับจะทยอยส่งภายในไม่กี่นาที` : ""}` });
}

export async function approveBroadcastAction(form: FormData) {
  const c = await requireAdmin("/admin/broadcast");
  if (!c.owner) go({ e: "เฉพาะผู้ดูแลสูงสุด" });
  const err = await withTenant(c.tid, (tx) => approveBroadcast(tx, c.tid, c.user.id, clean(form.get("id"), 40)));
  go(err ? { e: err } : { ok: "อนุมัติและส่งแล้ว" });
}
