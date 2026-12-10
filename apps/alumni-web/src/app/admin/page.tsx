import type { Metadata } from "next";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { cohorts } from "@/server/org";

export const metadata: Metadata = { title: "ผู้ดูแล" };
export const dynamic = "force-dynamic";

const ACT: Record<string, string> = { "signup:approve": "อนุมัติสมาชิก", "signup:reject": "ปฏิเสธคำขอ", "role:grant": "ตั้งประธานรุ่น", "role:revoke": "ถอนประธานรุ่น", "roster:import": "นำเข้ารายชื่อ",
  export: "ส่งออกรายชื่อ", "broadcast.sent": "ส่งข่าว", "broadcast.scheduled": "ตั้งเวลาส่งข่าว", "broadcast.approval": "ข่าวรออนุมัติ", "campaign.create": "สร้างแคมเปญ", "payment.confirm": "ยืนยันยอดบริจาค",
  "member:suspend": "ระงับสมาชิก", "member:activate": "เปิดใช้สมาชิก", "member:setGen": "ย้ายรุ่น", "member:remove": "นำออกจากทำเนียบ", "terms.accept": "ยอมรับเงื่อนไข", "pdpa.export": "ดาวน์โหลดข้อมูลตัวเอง", "pdpa.delete": "ลบบัญชี",
  "profile.update": "แก้ไขโปรไฟล์" };

export default async function Admin() {
  const c = await requireAdmin("/admin");
  const w = allTerms(c.cfg);
  const leadUnits = c.leads.map((g) => `${c.tid}-g${g}`);
  const scope = c.owner ? {} : { OR: c.leads.map((g) => ({ extra: { path: ["gen"], equals: g } })) };
  const [pending, log, gens, active, off, full] = await withTenant(c.tid, (tx) => Promise.all([
    tx.signupRequest.count({ where: { tenantId: c.tid, decision: null, ...(c.owner ? {} : { unitId: { in: leadUnits } }) } }),
    c.owner ? tx.auditLog.findMany({ where: { tenantId: c.tid }, orderBy: { at: "desc" }, take: 12, select: { id: true, action: true, actorId: true, at: true } }) : Promise.resolve([]),
    cohorts(tx, c.tid),
    tx.member.count({ where: { tenantId: c.tid, deletedAt: null, status: "ACTIVE", ...scope } }),
    tx.member.count({ where: { tenantId: c.tid, deletedAt: null, status: "SUSPENDED", ...scope } }),
    tx.member.count({ where: { tenantId: c.tid, deletedAt: null, status: "ACTIVE", ...scope, avatarKey: { not: null }, jobs: { some: {} }, contacts: { some: {} } } }),
  ]));
  const actors = log.length ? await withTenant(c.tid, (tx) => tx.member.findMany({ where: { tenantId: c.tid, userId: { in: [...new Set(log.map((l) => l.actorId).filter(Boolean) as string[])] } }, select: { userId: true, firstName: true, lastName: true } })) : [];
  const mine = (c.owner ? gens : gens.filter((g) => c.leads.includes(g.gen))).filter((g) => g.count > 0).sort((a, b) => a.gen - b.gen);
  const total = active + off + pending, mx = Math.max(1, ...mine.map((g) => g.count));
  const pct = active ? Math.round((full / active) * 100) : 0;
  return (
    <>
      <h1>ภาพรวม{w.member}</h1>
      <div className="kpis">
        <div className="kpi ink"><span className="sm muted">{w.member}ทั้งหมด</span><b>{total.toLocaleString("th-TH")}</b><span className="sm muted">{c.owner ? "ระบบรองรับ 60,000 คน" : `${w.cohort} ${c.leads.join(", ")}`}</span></div>
        <div className="kpi"><span className="sm muted">ยืนยันแล้ว</span><b>{active.toLocaleString("th-TH")}</b></div>
        <div className="kpi"><span className="sm muted">รอตรวจ</span><b>{pending}</b>{pending > 0 && <Link className="lnk sm" href="/admin/approvals">ตรวจเลย</Link>}</div>
        <div className="kpi"><span className="sm muted">ระงับ</span><b>{off}</b></div>
      </div>
      <div className="card"><h2>{w.member}ตาม{w.cohort}</h2>
        <div className="bars" style={{ marginTop: 12 }}>{mine.map((g) => <div key={g.gen} className="bar" style={{ gridTemplateColumns: "64px minmax(0,1fr) 40px" }}><span>{w.cohort} {g.gen}</span><span className="tr"><i style={{ width: `${(g.count / mx) * 100}%` }} /></span><b>{g.count}</b></div>)}
          {!mine.length && <p className="muted sm">ยังไม่มี{w.member}</p>}</div></div>
      <div className="card"><h2>โปรไฟล์ที่ข้อมูลครบ</h2><p className="muted sm">มีรูป การทำงาน และช่องทางติดต่อ</p>
        <div className="bar" style={{ gridTemplateColumns: "minmax(0,1fr) 48px", marginTop: 10 }}><span className="tr" style={{ height: 14 }}><i className="me" style={{ width: `${pct}%` }} /></span><b>{pct}%</b></div></div>
      {c.owner && log.length > 0 && <div className="card"><h2>ประวัติการทำงานล่าสุด</h2>
        <ul className="list-plain stack-sm sm" style={{ marginTop: 10 }}>{log.map((l) => { const a = actors.find((m) => m.userId === l.actorId); return (
          <li key={l.id} className="row between"><span>{ACT[l.action] || l.action} · {a ? `${a.firstName} ${a.lastName}` : "ระบบ"}</span><span className="muted">{l.at.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })}</span></li>); })}</ul></div>}
    </>
  );
}
