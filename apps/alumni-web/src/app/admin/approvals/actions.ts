"use server";
import { redirect } from "next/navigation";
import { newId, withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { clean, genOf } from "@/server/rules";

/** Approve or reject a signup. Owners decide any cohort, cohort leads only their own. */
export async function decideAction(form: FormData) {
  const c = await requireAdmin("/admin/approvals");
  const userId = clean(form.get("userId"), 40), ok = form.get("approve") === "1", reason = clean(form.get("reason"), 200) || null;
  const msg = await withTenant(c.tid, async (tx) => {
    const t = await tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } });
    if (t?.status === "SUSPENDED_READONLY") return "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว";
    const sr = await tx.signupRequest.findUnique({ where: { userId }, select: { tenantId: true, unitId: true, decision: true } });
    if (!sr || sr.tenantId !== c.tid) return "ไม่พบคำขอ";
    const g = genOf(sr.unitId);
    if (!c.owner && !(g && c.leads.includes(g))) return "คุณดูแลเฉพาะรุ่นของตัวเอง";
    if (sr.decision) return "คำขอนี้ตัดสินแล้ว";
    await tx.user.update({ where: { id: userId }, data: { status: ok ? "ACTIVE" : "REJECTED" } });
    await tx.member.updateMany({ where: { tenantId: c.tid, userId }, data: { status: ok ? "ACTIVE" : "PENDING" } });
    if (ok) {
      const m = await tx.member.findUnique({ where: { userId }, select: { id: true } });
      if (m) await tx.memberUnit.updateMany({ where: { memberId: m.id, unitId: sr.unitId }, data: { verified: true } });
    }
    await tx.signupRequest.update({ where: { userId }, data: { decision: ok ? "approved" : "rejected", decidedBy: c.user.id, decidedAt: new Date(), reason } });
    await tx.auditLog.create({ data: { id: newId(), tenantId: c.tid, actorId: c.user.id, action: ok ? "signup:approve" : "signup:reject", target: "user:" + userId } });
    return null;
  });
  redirect("/admin/approvals?" + new URLSearchParams(msg ? { e: msg } : { done: ok ? "approved" : "rejected" }));
}
