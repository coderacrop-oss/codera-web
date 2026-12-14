// Donations and sponsorship: campaigns, pledges with a transfer slip, owner confirmation that
// issues a gap-free receipt number (DN/INV-<BE year>-NNNN) and a PDF receipt, and the e-Donation
// mark. Mirrors the edge actions cpSave, pledge, payConfirm, eDonation, receiptUrl and the
// confirm_payment database function.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { TenantConfig } from "../config/schema";
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import { esc, sendMail } from "./mail";
import { getMailer } from "./providers";
import { clean } from "./rules";
import { publicUrl, put } from "./storage";

// ---------- tax ID: AES-GCM, same key and layout (iv | ciphertext | tag) as the edge function ----------
const taxKey = () => createHash("sha256").update("tax:" + (process.env.TAX_KEY || "local-dev-only")).digest();
export function encTax(v: string): Uint8Array<ArrayBuffer> {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", taxKey(), iv);
  const out = Buffer.concat([iv, c.update(v, "utf8"), c.final(), c.getAuthTag()]);
  return new Uint8Array(out);
}
export function decTax(b: Uint8Array | null | undefined): string {
  if (!b || b.length < 29) return "";
  try {
    const buf = Buffer.from(b), d = createDecipheriv("aes-256-gcm", taxKey(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(buf.length - 16));
    return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]).toString("utf8");
  } catch { return ""; }
}

const MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const thDate = (d: Date) => { const x = new Date(d.getTime() + 7 * 36e5); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear() + 543}`; };
/** Buddhist-era year in Bangkok time (UTC+7). Document numbers run per Thai calendar year, so 00:00-06:59 on 1 Jan belongs to the new year. */
export const thYear = (d: Date = new Date()) => new Date(d.getTime() + 7 * 36e5).getUTCFullYear() + 543;

/** Stock covers are stored as "cover-1".."cover-3"; anything else is an uploaded key. */
export const coverUrl = (k: string | null) => (!k ? "/img/cover-1.jpg" : /^cover-[1-3]$/.test(k) ? `/img/${k}.jpg` : publicUrl(k) || "/img/cover-1.jpg");

export async function campaigns(tx: Tx, tid: string) {
  const [cps, pls] = await Promise.all([
    tx.campaign.findMany({ where: { tenantId: tid }, orderBy: { createdAt: "desc" } }),
    tx.pledge.findMany({ where: { tenantId: tid }, select: { id: true, campaignId: true, payments: { where: { status: "confirmed" }, select: { amount: true } } } }),
  ]);
  return cps.map((cp) => {
    const ps = pls.filter((p) => p.campaignId === cp.id);
    const got = ps.reduce((s, p) => s + p.payments.reduce((a, x) => a + Number(x.amount), 0), 0);
    const open = cp.status === "open" && cp.endsAt > new Date();
    return { id: cp.id, name: cp.name, kind: cp.kind, goal: Number(cp.goal), got, people: ps.filter((p) => p.payments.length).length, endsAt: cp.endsAt, detail: cp.detail || "", open, cover: coverUrl(cp.coverKey) };
  });
}

export async function createCampaign(tx: Tx, tid: string, actorId: string, p: { name: string; kind: string; goal: number; end: string; detail: string }) {
  const name = clean(p.name, 120), goal = Math.round(p.goal);
  if (!name || !(goal >= 1000)) return "ใส่ชื่อและเป้าหมายอย่างน้อย 1,000 บาท";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.end) || new Date(p.end + "T23:59:59+07:00") < new Date()) return "เลือกวันปิดรับที่ยังไม่ผ่านมา";
  const id = newId();
  await tx.campaign.create({ data: { id, tenantId: tid, name, kind: p.kind === "sponsor" ? "sponsor" : "donation", goal, endsAt: new Date(p.end + "T23:59:59+07:00"), detail: clean(p.detail, 2000) || null, coverKey: "cover-1", status: "open" } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "campaign.create", target: id, diff: { name, goal } } });
  return null;
}

export async function closeCampaign(tx: Tx, tid: string, actorId: string, id: string) {
  await tx.campaign.updateMany({ where: { tenantId: tid, id }, data: { status: "closed" } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "campaign.close", target: id } });
}

export type PledgeInput = { campaignId: string; amount: number; name: string; company: boolean; wantsTax: boolean; taxId: string; anonymous: boolean; method: "promptpay" | "transfer"; slipKey: string | null };

export async function createPledge(tx: Tx, tid: string, member: { id: string; firstName: string; lastName: string }, p: PledgeInput): Promise<{ error: string } | { id: string }> {
  const cp = await tx.campaign.findFirst({ where: { tenantId: tid, id: p.campaignId }, select: { id: true, kind: true, status: true, endsAt: true } });
  if (!cp || cp.status !== "open" || cp.endsAt < new Date()) return { error: "แคมเปญนี้ปิดรับแล้ว" };
  const amount = Math.round(p.amount);
  if (!(amount >= 100 && amount <= 10_000_000)) return { error: "จำนวนเงินต้องอยู่ระหว่าง 100 ถึง 10,000,000 บาท" };
  const tax = p.taxId.replace(/\D/g, "");
  if (p.wantsTax && tax.length !== 13) return { error: "เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก" };
  const id = newId();
  await tx.pledge.create({ data: { id, tenantId: tid, campaignId: cp.id, memberId: member.id, kind: cp.kind === "sponsor" ? "sponsor" : "donation", payerType: p.company ? "company" : "person",
    payerName: clean(p.name, 120) || `${member.firstName} ${member.lastName}`, wantsTaxDeduction: p.wantsTax, taxIdEnc: tax ? encTax(tax) : null, anonymous: p.anonymous, amount } });
  await tx.payment.create({ data: { id: newId(), tenantId: tid, pledgeId: id, method: p.method, amount, status: "pending", slipKey: p.slipKey } });
  return { id };
}

export async function myPledges(tx: Tx, tid: string, memberId: string) {
  const ps = await tx.pledge.findMany({ where: { tenantId: tid, memberId }, orderBy: { createdAt: "desc" },
    select: { id: true, amount: true, createdAt: true, campaign: { select: { name: true } }, payments: { select: { status: true } }, docs: { select: { number: true }, orderBy: { issuedAt: "desc" }, take: 1 } } });
  return ps.map((p) => ({ id: p.id, campaign: p.campaign.name, amount: Number(p.amount), at: p.createdAt, confirmed: p.payments.some((x) => x.status === "confirmed"), doc: p.docs[0]?.number || "" }));
}

export async function pledgesForOwner(tx: Tx, tid: string) {
  const ps = await tx.pledge.findMany({ where: { tenantId: tid }, orderBy: { createdAt: "desc" }, take: 300,
    select: { id: true, kind: true, payerName: true, payerType: true, amount: true, wantsTaxDeduction: true, createdAt: true, campaignId: true, campaign: { select: { name: true } },
      payments: { select: { method: true, status: true, slipKey: true } }, docs: { select: { number: true, eDonation: true, pdfKey: true }, orderBy: { issuedAt: "desc" }, take: 1 } } });
  return ps.map((p) => ({ id: p.id, kind: p.kind, who: p.payerName, company: p.payerType === "company", amount: Number(p.amount), at: p.createdAt, campaign: p.campaign.name, campaignId: p.campaignId, wantsTax: p.wantsTaxDeduction,
    method: p.payments[0]?.method || "", confirmed: p.payments.some((x) => x.status === "confirmed"), slipKey: p.payments.find((x) => x.slipKey)?.slipKey || null,
    doc: p.docs[0]?.number || "", eDonation: p.docs[0]?.eDonation || "", pdf: !!p.docs[0]?.pdfKey }));
}

/** Confirm the money, take the next number and create the document in one transaction. Null when already confirmed. */
export async function confirmPayment(tx: Tx, tid: string, actorId: string, pledgeId: string) {
  const pl = await tx.pledge.findFirst({ where: { tenantId: tid, id: pledgeId }, select: { id: true, kind: true } });
  if (!pl) return { error: "ไม่พบรายการ" };
  const upd = await tx.payment.updateMany({ where: { tenantId: tid, pledgeId, status: { not: "confirmed" } }, data: { status: "confirmed", confirmedBy: actorId, confirmedAt: new Date() } });
  if (!upd.count) return { number: null };
  const type = pl.kind === "sponsor" ? "INV" : "DN", year = thYear();
  const seq = await tx.docSequence.upsert({ where: { tenantId_type_year: { tenantId: tid, type, year } }, create: { tenantId: tid, type, year, next: 2 }, update: { next: { increment: 1 } } });
  const number = `${type}-${year}-${String(seq.next - 1).padStart(4, "0")}`;
  await tx.taxDocument.create({ data: { id: newId(), tenantId: tid, pledgeId, type, number, eDonation: "pending" } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "payment.confirm", target: pledgeId, diff: { number } } });
  return { number, type };
}

export async function markEDonation(tx: Tx, tid: string, pledgeId: string) {
  await tx.taxDocument.updateMany({ where: { tenantId: tid, pledgeId }, data: { eDonation: "recorded" } });
}

// ---------- PDF receipt ----------
function bahtText(n: number) {
  const d = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"], u = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  const grp = (x: number): string => {
    if (x >= 1e6) return grp(Math.floor(x / 1e6)) + "ล้าน" + grp(x % 1e6);
    const s = String(x); let o = "";
    for (let i = 0; i < s.length; i++) {
      const v = +s[i], pos = s.length - i - 1;
      if (!v) continue;
      if (pos === 1 && v === 1) o += "สิบ"; else if (pos === 1 && v === 2) o += "ยี่สิบ"; else if (pos === 0 && v === 1 && s.length > 1) o += "เอ็ด"; else o += d[v] + u[pos];
    }
    return o;
  };
  const b = Math.floor(n), st = Math.round((n - b) * 100);
  return (b ? grp(b) + "บาท" : "") + (st ? grp(st) + "สตางค์" : "ถ้วน");
}
export { bahtText };

let FONTS: [Uint8Array, Uint8Array] | null = null;
async function fonts() {
  const dir = join(/*turbopackIgnore: true*/ process.cwd(), "assets/fonts");
  FONTS ??= [await readFile(join(dir, "Sarabun-Regular.ttf")), await readFile(join(dir, "Sarabun-Bold.ttf"))];
  return FONTS;
}

type R = { org: string; addr: string; taxId: string; title: string; number: string; date: string; payer: string; payerTax: string; campaign: string; amount: number; note: string };
export async function receiptPdf(r: R) {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const fontkit = (await import("@pdf-lib/fontkit")).default;
  const [fr, fb] = await fonts();
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`${r.title} ${r.number}`); doc.setAuthor(r.org);
  const Rg = await doc.embedFont(fr, { subset: true }), Bd = await doc.embedFont(fb, { subset: true });
  const pg = doc.addPage([595.28, 841.89]); const ink = rgb(0.08, 0.08, 0.08), mute = rgb(0.4, 0.4, 0.4);
  let y = 790;
  const tx = (s: string, x: number, yy: number, o: { size?: number; b?: boolean; c?: ReturnType<typeof rgb> } = {}) => pg.drawText(String(s || ""), { x, y: yy, size: o.size || 11, font: o.b ? Bd : Rg, color: o.c || ink });
  tx(r.org, 50, y, { b: true, size: 16 }); y -= 18;
  if (r.addr) { tx(r.addr, 50, y, { c: mute, size: 10 }); y -= 14; }
  if (r.taxId) { tx("เลขประจำตัวผู้เสียภาษี " + r.taxId, 50, y, { c: mute, size: 10 }); y -= 14; }
  tx(r.title, 545 - Bd.widthOfTextAtSize(r.title, 18), 790, { b: true, size: 18 });
  tx("เลขที่ " + r.number, 545 - Rg.widthOfTextAtSize("เลขที่ " + r.number, 11), 768);
  tx("วันที่ " + r.date, 545 - Rg.widthOfTextAtSize("วันที่ " + r.date, 11), 752);
  y = 700; pg.drawLine({ start: { x: 50, y: y + 14 }, end: { x: 545, y: y + 14 }, thickness: 0.6, color: mute });
  tx("ได้รับเงินจาก", 50, y, { c: mute }); tx(r.payer, 185, y, { b: true }); y -= 18;
  if (r.payerTax) { tx("เลขประจำตัวผู้เสียภาษี", 50, y, { c: mute }); tx(r.payerTax, 185, y); y -= 18; }
  tx("เพื่อ", 50, y, { c: mute }); tx(r.campaign, 185, y); y -= 34;
  pg.drawRectangle({ x: 50, y: y - 10, width: 495, height: 40, color: rgb(0.95, 0.95, 0.93) });
  tx("จำนวนเงิน", 62, y + 4, { c: mute }); const amt = r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 }) + " บาท";
  tx(amt, 533 - Bd.widthOfTextAtSize(amt, 14), y + 2, { b: true, size: 14 }); y -= 30;
  tx("(" + bahtText(r.amount) + ")", 50, y); y -= 40;
  if (r.note) for (const line of r.note.split("\n")) { tx(line, 50, y, { c: mute, size: 9.5 }); y -= 13; }
  tx("ออกโดยระบบอิเล็กทรอนิกส์ ไม่ต้องลงลายมือชื่อ", 50, 60, { c: mute, size: 9 });
  return await doc.save();
}

/** Build the PDF, store it in the private receipts bucket, save its key, and email it when mail is on. */
export async function issueReceipt(tx: Tx, cfg: TenantConfig, tid: string, pledgeId: string, number: string, type: string) {
  const pl = await tx.pledge.findFirst({ where: { tenantId: tid, id: pledgeId }, select: { memberId: true, payerName: true, amount: true, wantsTaxDeduction: true, taxIdEnc: true, campaign: { select: { name: true } } } });
  if (!pl) return null;
  const doc = await tx.taxDocument.findFirst({ where: { tenantId: tid, number }, select: { issuedAt: true } });
  const fin = cfg.finance || {};
  const tax = decTax(pl.taxIdEnc);
  const bytes = await receiptPdf({ org: fin.legalName || cfg.name.th, addr: fin.address || "", taxId: fin.taxId || "", title: type === "INV" ? "ใบเสร็จรับเงิน (สปอนเซอร์)" : "ใบเสร็จรับเงินบริจาค",
    number, date: thDate(doc?.issuedAt || new Date()), payer: pl.payerName, payerTax: tax ? tax.replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, "$1-$2-$3-$4-$5") : "", campaign: pl.campaign.name, amount: Number(pl.amount),
    note: type === "DN" ? (pl.wantsTaxDeduction ? "ผู้บริจาคแจ้งความประสงค์ใช้สิทธิลดหย่อนภาษี ข้อมูลส่งเข้าระบบ e-Donation ของกรมสรรพากรโดยผู้รับบริจาค" : "") : "เงินสนับสนุนตามแพ็กเกจสปอนเซอร์" });
  const key = `${tid}/${number}.pdf`;
  await put("receipts", key, bytes, "application/pdf");
  await tx.taxDocument.updateMany({ where: { tenantId: tid, number }, data: { pdfKey: key } });
  if (pl.memberId) {
    const m = await tx.member.findUnique({ where: { id: pl.memberId }, select: { user: { select: { email: true } } } });
    if (m?.user?.email) await sendMail(m.user.email, `ใบเสร็จ ${number} · ${cfg.name.th}`, `<p>ขอบคุณที่ร่วมสนับสนุน ${esc(pl.campaign.name)}</p><p>แนบใบเสร็จเลขที่ ${number} มาในอีเมลนี้</p>`,
      [{ filename: `${number}.pdf`, content: Buffer.from(bytes).toString("base64") }], await getMailer(tx, tid)).catch(() => false);
  }
  return key;
}
