"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { approveBroadcast, saveBroadcast } from "@/server/broadcast";
import { esc, mailOn, sendMail } from "@/server/mail";
import { clean } from "@/server/rules";

const go = (q: Record<string, string>): never => redirect("/admin/broadcast?" + new URLSearchParams(q.e ? { ...q, new: "1" } : q));

export async function lineReady(tid: string) {
  const t = await withTenant(tid, (tx) => tx.tenant.findUnique({ where: { id: tid }, select: { config: true, status: true } }));
  return { line: !!((t?.config as { line?: { channelToken?: string } } | null)?.line?.channelToken), readonly: t?.status === "SUSPENDED_READONLY" };
}

export async function sendBroadcastAction(form: FormData) {
  const c = await requireAdmin("/admin/broadcast");
  if (!c.cfg.features.broadcast) redirect("/admin");
  const g = (k: string) => String(form.get(k) ?? "");
  if (form.get("test") === "1") {
    if (!mailOn()) go({ e: "ยังไม่ได้ตั้งค่าการส่งอีเมลของระบบ" });
    const ok = await sendMail(c.user.email, "[ทดสอบ] " + clean(g("subject"), 80), `<p>${esc(g("body").slice(0, 3000)).replace(/\n/g, "<br>")}</p>`);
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
