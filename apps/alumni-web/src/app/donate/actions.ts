"use server";
import { redirect } from "next/navigation";
import { newId, withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { createPledge } from "@/server/donation";
import { clean } from "@/server/rules";
import { fileBytes, imageType, put } from "@/server/storage";

const go = (q: Record<string, string>): never => redirect("/donate?" + new URLSearchParams(q));

export async function pledgeAction(form: FormData) {
  const c = await requireMember("/donate");
  if (!c.cfg.features.donation) redirect("/");
  const t = await withTenant(c.tid, (tx) => tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } }));
  if (t?.status === "SUSPENDED_READONLY") go({ e: "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว" });
  const method = form.get("method") === "transfer" ? "transfer" : "promptpay";
  let slipKey: string | null = null;
  const slip = await fileBytes(form.get("slip"));
  if (method === "transfer" && !slip) go({ e: "แนบสลิปการโอน" });
  if (slip) {
    const it = imageType(slip);
    if (typeof it === "string") go({ e: it });
    const { ext, type } = it as { ext: string; type: string };
    slipKey = `${c.tid}/slip-${newId()}.${ext}`;
    await put("slips", slipKey, slip, type);
  }
  const r = await withTenant(c.tid, (tx) => createPledge(tx, c.tid, c.member, {
    campaignId: clean(form.get("campaignId"), 40), amount: Number(String(form.get("amount") || "").replace(/[, ]/g, "")), name: String(form.get("name") ?? ""),
    company: form.get("company") === "on", wantsTax: form.get("wantsTax") === "on", taxId: String(form.get("taxId") ?? ""), anonymous: form.get("anonymous") === "on", method, slipKey,
  }));
  if ("error" in r) go({ e: r.error });
  go({ ok: "ขอบคุณที่ร่วมสนับสนุน สมาคมจะตรวจยอดแล้วออกใบเสร็จให้ ดาวน์โหลดได้ที่หน้านี้" });
}
