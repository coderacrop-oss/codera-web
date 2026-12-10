"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { newInviteCode, setLeader } from "@/server/org";
import { clean } from "@/server/rules";

const ro = async (tid: string) => (await withTenant(tid, (tx) => tx.tenant.findUnique({ where: { id: tid }, select: { status: true } })))?.status === "SUSPENDED_READONLY";

export async function setLeaderAction(form: FormData) {
  const c = await requireAdmin("/org");
  const gen = Number(form.get("gen")) || 0, to = String(form.get("back") || `/org/${gen}`);
  const path = to.startsWith("/admin/members") ? to : `/org/${gen}`;
  if (!c.owner) redirect(`${path}${path.includes("?") ? "&" : "?"}e=` + encodeURIComponent("เฉพาะผู้ดูแลสูงสุดตั้งประธานรุ่นได้"));
  if (await ro(c.tid)) redirect(`${path}${path.includes("?") ? "&" : "?"}e=` + encodeURIComponent("องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว"));
  const on = form.get("on") === "1";
  const err = await withTenant(c.tid, (tx) => setLeader(tx, c.tid, c.user.id, clean(form.get("memberId"), 40), on));
  redirect(`${path}${path.includes("?") ? "&" : "?"}` + new URLSearchParams(err ? { e: err } : { ok: on ? "ตั้งเป็นประธานรุ่นแล้ว" : "ถอนประธานรุ่นแล้ว" }));
}

export async function newCodeAction(form: FormData) {
  const c = await requireAdmin("/org");
  const gen = Number(form.get("gen")) || 0;
  if (!c.owner && !c.leads.includes(gen)) redirect(`/org/${gen}?e=` + encodeURIComponent("สร้างรหัสได้เฉพาะรุ่นที่ดูแล"));
  if (await ro(c.tid)) redirect(`/org/${gen}?e=` + encodeURIComponent("องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว"));
  const r = await withTenant(c.tid, (tx) => newInviteCode(tx, c.cfg, c.tid, c.user.id, gen));
  redirect(`/org/${gen}?` + new URLSearchParams({ code: r.code, days: String(r.days) }));
}
