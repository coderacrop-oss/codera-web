import type { Metadata } from "next";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";

export const metadata: Metadata = { title: "ผู้ดูแล" };
export const dynamic = "force-dynamic";

const ACT: Record<string, string> = { "signup:approve": "อนุมัติสมาชิก", "signup:reject": "ปฏิเสธคำขอ", "role:grant": "ตั้งประธานรุ่น", "role:revoke": "ถอนประธานรุ่น", "roster:import": "นำเข้ารายชื่อ",
  export: "ส่งออกรายชื่อ", "broadcast.sent": "ส่งข่าว", "broadcast.scheduled": "ตั้งเวลาส่งข่าว", "broadcast.approval": "ข่าวรออนุมัติ", "campaign.create": "สร้างแคมเปญ", "payment.confirm": "ยืนยันยอดบริจาค",
  "member:suspend": "ระงับสมาชิก", "member:activate": "เปิดใช้สมาชิก", "member:setGen": "ย้ายรุ่น", "member:remove": "นำออกจากทำเนียบ", "terms.accept": "ยอมรับเงื่อนไข", "pdpa.export": "ดาวน์โหลดข้อมูลตัวเอง", "pdpa.delete": "ลบบัญชี" };

export default async function Admin() {
  const c = await requireAdmin("/admin");
  const w = allTerms(c.cfg), f = c.cfg.features;
  const leadUnits = c.leads.map((g) => `${c.tid}-g${g}`);
  const [pending, log] = await withTenant(c.tid, (tx) => Promise.all([
    tx.signupRequest.count({ where: { tenantId: c.tid, decision: null, ...(c.owner ? {} : { unitId: { in: leadUnits } }) } }),
    c.owner ? tx.auditLog.findMany({ where: { tenantId: c.tid }, orderBy: { at: "desc" }, take: 20, select: { id: true, action: true, actorId: true, at: true } }) : Promise.resolve([]),
  ]));
  const actors = log.length ? await withTenant(c.tid, (tx) => tx.member.findMany({ where: { tenantId: c.tid, userId: { in: [...new Set(log.map((l) => l.actorId).filter(Boolean) as string[])] } }, select: { userId: true, firstName: true, lastName: true } })) : [];
  const tiles = [
    { href: "/admin/approvals", t: "อนุมัติสมาชิก", d: pending ? `${pending} คำขอรออยู่` : "ไม่มีคำขอค้าง", show: true },
    { href: "/admin/members", t: `${w.member}ทั้งหมด`, d: "ระงับ ย้ายรุ่น ตั้งประธานรุ่น", show: c.owner },
    { href: "/org", t: `แผนผัง${w.cohort}`, d: "รหัสเชิญและประธานรุ่น", show: f.orgChart },
    { href: "/admin/io", t: "นำเข้าและส่งออก", d: "รายชื่อสำหรับยืนยันตัวตน ไฟล์ Excel", show: c.owner && (f.excelImport || f.excelExport) },
    { href: "/admin/broadcast", t: "บรอดแคสต์", d: "ส่งข่าวทางอีเมล LINE และในระบบ", show: f.broadcast },
    { href: "/admin/donations", t: `${w.donate}และใบเสร็จ`, d: "แคมเปญ ยืนยันยอด ออกใบเสร็จ", show: c.owner && f.donation },
  ].filter((x) => x.show);
  return (
    <div className="stack">
      <div><span className="eyebrow">{c.owner ? "ผู้ดูแลสูงสุด" : `${w.cohortLead} ${w.cohort} ${c.leads.join(", ")}`}</span><h1>ผู้ดูแล</h1></div>
      <ul className="grid cards">{tiles.map((x) => <li key={x.href}><Link className="card tile" href={x.href}><b>{x.t}</b><span className="muted sm">{x.d}</span></Link></li>)}</ul>
      {c.owner && <section className="card stack"><h2>ประวัติการทำงานล่าสุด</h2>
        <ul className="list-plain sm stack-sm">{log.map((l) => { const a = actors.find((m) => m.userId === l.actorId); return (
          <li key={l.id}>{l.at.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })} · {a ? `${a.firstName} ${a.lastName}` : "ระบบ"} · {ACT[l.action] || l.action}</li>); })}</ul>
      </section>}
    </div>
  );
}
