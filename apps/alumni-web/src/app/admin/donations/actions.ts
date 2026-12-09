"use server";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { closeCampaign, confirmPayment, createCampaign, issueReceipt, markEDonation } from "@/server/donation";
import { clean } from "@/server/rules";
import { markEDonationDocs } from "@/server/edonation";

const go = (q: Record<string, string>): never => redirect("/admin/donations?" + new URLSearchParams(q));
async function owner() {
  const c = await requireAdmin("/admin/donations");
  if (!c.owner || !c.cfg.features.donation) redirect("/admin");
  const t = await withTenant(c.tid, (tx) => tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } }));
  if (t?.status === "SUSPENDED_READONLY") go({ e: "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว" });
  return c;
}

export async function createCampaignAction(form: FormData) {
  const c = await owner();
  const err = await withTenant(c.tid, (tx) => createCampaign(tx, c.tid, c.user.id, { name: String(form.get("name") ?? ""), kind: String(form.get("kind")), goal: Number(String(form.get("goal") || "").replace(/[, ]/g, "")),
    end: String(form.get("end") ?? ""), detail: String(form.get("detail") ?? "") }));
  go(err ? { e: err } : { ok: "สร้างแคมเปญแล้ว" });
}

export async function closeCampaignAction(form: FormData) {
  const c = await owner();
  await withTenant(c.tid, (tx) => closeCampaign(tx, c.tid, c.user.id, clean(form.get("id"), 40)));
  go({ ok: "ปิดรับแคมเปญแล้ว" });
}

export async function confirmPaymentAction(form: FormData) {
  const c = await owner();
  const id = clean(form.get("id"), 40);
  const r = await withTenant(c.tid, (tx) => confirmPayment(tx, c.tid, c.user.id, id));
  if ("error" in r) go({ e: r.error! });
  if (!r.number) go({ ok: "รายการนี้ยืนยันไปแล้ว" });
  // The number is committed before the PDF: a failed PDF is rebuilt when someone opens the receipt.
  const pdf = await withTenant(c.tid, (tx) => issueReceipt(tx, c.cfg, c.tid, id, r.number!, r.type!)).catch(() => null);
  go({ ok: `ยืนยันยอดแล้ว ออกใบเสร็จเลขที่ ${r.number}${pdf ? "" : " (สร้าง PDF ไม่สำเร็จ จะสร้างใหม่ตอนเปิดดู)"}` });
}

export async function eDonationAction(form: FormData) {
  const c = await owner();
  await withTenant(c.tid, (tx) => markEDonation(tx, c.tid, clean(form.get("id"), 40)));
  go({ ok: "บันทึกว่าส่งเข้า e-Donation แล้ว" });
}

export async function eDonationDoneAction(form: FormData) {
  const c = await owner();
  if (form.get("confirm") !== "on") go({ e: "ติ๊กยืนยันว่าอัปโหลดในเว็บกรมสรรพากรแล้วก่อน" });
  const n = await withTenant(c.tid, (tx) => markEDonationDocs(tx, c.tid, c.user.id, form.getAll("n").map((x) => clean(x, 30))));
  go({ ok: `บันทึกว่าส่ง e-Donation แล้ว ${n} รายการ` });
}
