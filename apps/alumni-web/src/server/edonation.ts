// e-Donation: the Revenue Department has no public API for donation recipients. A recipient
// keys each donation in, or uploads a tab-delimited .txt saved from the RD Excel template.
// This builds that file from confirmed donation receipts whose donor asked for the deduction.
// Layout from the RD manual for recipients (คู่มือระบบบริจาคอิเล็กทรอนิกส์ v2, table 1.1):
//   1 date DDMMYYYY (Buddhist year)  2 donor type 1 person / 2 juristic  3 tax ID 13 digits
//   4 title <=20 (person)  5 first name <=50  6 last name <=50  7 juristic name <=100
//   8 cash baht 0.00  9 property description <=100  10 property value 0.00
// Rule from the same manual: a donation must be recorded by the 5th of the next month.
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import { decTax } from "./donation";

const TITLES = ["นางสาว", "นาง", "นาย", "ด.ช.", "ด.ญ.", "เด็กชาย", "เด็กหญิง", "ดร.", "Mr.", "Mrs.", "Ms.", "Miss"];
const cut = (s: string, n: number) => [...String(s ?? "").replace(/[\t\r\n]+/g, " ").trim()].slice(0, n).join("");

/** "นางสาวกมลา ศรีสวัสดิ์" -> title นางสาว, first กมลา, last ศรีสวัสดิ์ */
export function splitName(full: string) {
  let s = String(full || "").trim().replace(/\s+/g, " "), title = "";
  for (const t of TITLES) if (s.startsWith(t)) { title = t; s = s.slice(t.length).trim(); break; }
  const [first = "", ...rest] = s.split(" ");
  return { title, first, last: rest.join(" ") };
}

const bkk = (d: Date) => new Date(d.getTime() + 7 * 36e5);
export const rdDate = (d: Date) => { const x = bkk(d); return `${String(x.getUTCDate()).padStart(2, "0")}${String(x.getUTCMonth() + 1).padStart(2, "0")}${x.getUTCFullYear() + 543}`; };
/** End of the 5th day of the month after the donation, Bangkok time. */
export const rdDeadline = (d: Date) => { const x = bkk(d); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 5, 23, 59, 59) - 7 * 36e5); };

/** Thai text as Windows-874 (TIS-620), the code page Excel on Thai Windows uses for "Text (Tab delimited)". */
export function tis620(text: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(text.length));
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    out[n++] = c < 0x80 ? c : c >= 0x0e01 && c <= 0x0e5b ? c - 0x0e01 + 0xa1 : 0x3f; // anything else becomes "?"
  }
  return out.slice(0, n);
}

export type EDonRow = { docId: string; pledgeId: string; number: string; who: string; company: boolean; amount: number; at: Date; deadline: Date; late: boolean; problem: string; line: string };

/** Confirmed DN receipts that wait for e-Donation, with the file line for each and any reason it cannot go in. */
export async function eDonationQueue(tx: Tx, tid: string, now = new Date()): Promise<EDonRow[]> {
  const docs = await tx.taxDocument.findMany({ where: { tenantId: tid, type: "DN", eDonation: "pending", pledge: { wantsTaxDeduction: true, kind: "donation" } }, orderBy: { issuedAt: "asc" },
    select: { id: true, number: true, issuedAt: true, pledge: { select: { id: true, payerType: true, payerName: true, taxIdEnc: true, amount: true, payments: { where: { status: "confirmed" }, select: { amount: true, confirmedAt: true } } } } } });
  return docs.map((d) => {
    const p = d.pledge, company = p.payerType === "company", tax = decTax(p.taxIdEnc).replace(/\D/g, "");
    const at = p.payments[0]?.confirmedAt || d.issuedAt, amount = p.payments.reduce((s, x) => s + Number(x.amount), 0) || Number(p.amount);
    const n = splitName(p.payerName), deadline = rdDeadline(at);
    const problem = tax.length !== 13 ? "ไม่มีเลขผู้เสียภาษี 13 หลัก" : !company && !n.last ? "ชื่อไม่มีนามสกุล" : "";
    const cols = [rdDate(at), company ? "2" : "1", tax, company ? "" : cut(n.title, 20), company ? "" : cut(n.first, 50), company ? "" : cut(n.last, 50), company ? cut(p.payerName, 100) : "", amount.toFixed(2), "", "0.00"];
    return { docId: d.id, pledgeId: p.id, number: d.number, who: p.payerName, company, amount, at, deadline, late: now > deadline, problem, line: cols.join("\t") };
  });
}

/** The upload file for rows that can go in. Logged, because the file carries tax IDs in clear text. */
export async function eDonationFile(tx: Tx, tid: string, actorId: string) {
  const rows = (await eDonationQueue(tx, tid)).filter((r) => !r.problem);
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "edonation.export", target: "file", diff: { docs: rows.map((r) => r.number) } } });
  return { rows, bytes: tis620(rows.map((r) => r.line).join("\r\n") + (rows.length ? "\r\n" : "")) };
}

/** After the admin uploaded the file to the RD site: mark exactly those receipts as recorded. */
export async function markEDonationDocs(tx: Tx, tid: string, actorId: string, numbers: string[]) {
  const list = [...new Set(numbers.map((x) => x.trim()).filter((x) => /^DN-\d{4}-\d{4,}$/.test(x)))].slice(0, 500);
  if (!list.length) return 0;
  const r = await tx.taxDocument.updateMany({ where: { tenantId: tid, type: "DN", eDonation: "pending", number: { in: list } }, data: { eDonation: "recorded" } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "edonation.recorded", target: "docs", diff: { docs: list, count: r.count } } });
  return r.count;
}
