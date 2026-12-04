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
  "member:suspend": "ระงับสมาชิก", "member:activate": "เปิดใช้สมาชิก", "member:setGen": "ย้ายรุ่น", "member:remove": "นำออกจากทำเนียบ", "terms.accept": "ยอมรับเงื่อนไข", "pdpa.export": "ดาวน์โหลดข้อมูลตัวเอง", "pdpa.delete": "ลบบัญชี" };

export default async function Admin() {
  const c = await requireAdmin("/admin");
  const w = allTerms(c.cfg), f = c.cfg.features;
  const leadUnits = c.leads.map((g) => `${c.tid}-g${g}`);
  const [pending, log, gens, filled] = await withTenant(c.tid, (tx) => Promise.all([
    tx.signupRequest.count({ where: { tenantId: c.tid, decision: null, ...(c.owner ? {} : { unitId: { in: leadUnits } }) } }),
    c.owner ? tx.auditLog.findMany({ where: { tenantId: c.tid }, orderBy: { at: "desc" }, take: 20, select: { id: true, action: true, actorId: true, at: true } }) : Promise.resolve([]),
    cohorts(tx, c.tid),
    tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null, headline: { not: null }, NOT: { headline: "" } } }),
  ]));
  const mine = c.owner ? gens : gens.filter((g) => c.leads.includes(g.gen));
  const total = mine.reduce((n, g) => n + g.count, 0), all = gens.reduce((n, g) => n + g.count, 0);
  const pct = all ? Math.round((filled / all) * 100) : 0;
  const bars = mine.filter((g) => g.count > 0).sort((a, b) => a.gen - b.gen).slice(-15);
  const max = Math.max(1, ...bars.map((g) => g.count));
  const actors = log.length ? await withTenant(c.tid, (tx) => tx.member.findMany({ where: { tenantId: c.tid, userId: { in: [...new Set(log.map((l) => l.actorId).filter(Boolean) as string[])] } }, select: { userId: true, firstName: true, lastName: true } })) : [];
  const kpis = [
    { n: total.toLocaleString("th-TH"), t: `${w.member}${c.owner ? "ทั้งหมด" : "ในรุ่นที่ดูแล"}` },
    { n: String(pending), t: "คำขอรออนุมัติ", href: "/admin/approvals" },
    { n: String(mine.filter((g) => g.count > 0).length), t: `${w.cohort}ที่มี${w.member}` },
    { n: `${pct}%`, t: "กรอกตำแหน่งงานแล้ว" },
  ];
  return (
    <>
      <div><span className="eyebrow">ADMIN · OVERVIEW</span><h1>ภาพรวม<em>สมาคม</em></h1></div>
      <ul className="kpis list-plain">{kpis.map((k, i) => <li key={i} className={"kpi" + (i === 0 ? " ink" : "")}>
        {k.href ? <Link href={k.href}><b>{k.n}</b><span>{k.t}</span></Link> : <><b>{k.n}</b><span>{k.t}</span></>}</li>)}</ul>
      <div className={c.owner ? "g2" : ""}>
        <section className="card"><h2>{w.member}ตาม{w.cohort}</h2>
          {bars.length ? <ul className="bars list-plain" aria-label={`จำนวน${w.member}ตาม${w.cohort}`}>{bars.map((g) => <li key={g.gen}><span className="bl">{w.cohort} {g.gen}</span>
            <span className="bt"><i style={{ width: `${Math.max(2, (g.count / max) * 100)}%` }} /></span><span className="bn">{g.count}</span></li>)}</ul>
            : <p className="muted sm">ยังไม่มี{w.member}</p>}</section>
        {c.owner && <section className="card stack-sm"><h2>ความครบถ้วนของโปรไฟล์</h2>
          <div className="meter" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="กรอกตำแหน่งงานแล้ว"><i style={{ width: `${pct}%` }} /></div>
          <p className="muted sm">{filled.toLocaleString("th-TH")} จาก {all.toLocaleString("th-TH")} คนใส่ตำแหน่งและที่ทำงานแล้ว</p>
          {pending > 0 && <Link className="btn pri sm" href="/admin/approvals">ดูคำขอ {pending} รายการ</Link>}</section>}
      </div>
      {c.owner && <section className="card stack"><h2>ประวัติการทำงานล่าสุด</h2>
        <ul className="list-plain sm stack-sm">{log.map((l) => { const a = actors.find((m) => m.userId === l.actorId); return (
          <li key={l.id}>{l.at.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })} · {a ? `${a.firstName} ${a.lastName}` : "ระบบ"} · {ACT[l.action] || l.action}</li>); })}</ul>
      </section>}
    </>
  );
}
