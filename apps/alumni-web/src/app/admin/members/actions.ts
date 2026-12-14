"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { memberAdmin } from "@/server/org";
import { clean } from "@/server/rules";

export async function memberAdminAction(form: FormData) {
  const c = await requireAdmin("/admin/members");
  if (!c.owner) redirect("/admin");
  const back = String(form.get("back") || "/admin/members");
  const to = back.startsWith("/admin/members") ? back : "/admin/members";
  const t = await withTenant(c.tid, (tx) => tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } }));
  const err = t?.status === "SUSPENDED_READONLY" ? "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว"
    : await withTenant(c.tid, (tx) => memberAdmin(tx, c.tid, { userId: c.user.id, memberId: c.member.id }, clean(form.get("memberId"), 40), String(form.get("op")), Number(form.get("gen")) || undefined));
  redirect(to + (to.includes("?") ? "&" : "?") + new URLSearchParams(err ? { e: err } : { ok: "บันทึกแล้ว" }));
}
