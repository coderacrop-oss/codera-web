import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { tenantDetail } from "@/server/platform";
import { requireConsole } from "../../guard";
import { statusAction } from "../../actions";
import { STATUS, n, when } from "../../labels";

export const metadata: Metadata = { title: "รายละเอียดองค์กร" };
export const dynamic = "force-dynamic";

const ROLE = (r: string) => { const [k, u] = r.split(":"); return k === "OWNER" ? "เจ้าของ" : k === "UNIT_ADMIN" ? `ผู้นำรุ่น ${u?.split("-g").pop() || ""}` : k === "DATA_ADMIN" ? "ผู้ดูแลข้อมูล" : k === "FINANCE" ? "การเงิน" : k; };

export default async function TenantPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const me = await requireConsole();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const d = await tenantDetail(me.id, decodeURIComponent(id), "เปิดดูจาก Console");
  if (!d) notFound();
  const t = d.tenant, open = t.status === "ACTIVE";
  const active = d.members.filter((m) => m.status === "ACTIVE").length;
  return (
    <>
      <div><Link className="lnk sm" href="/console">← องค์กรทั้งหมด</Link>
        <div className="row between" style={{ marginTop: 8 }}><h1>{t.short || t.name}</h1><span className={"pill " + (STATUS[t.status]?.[1] || "p-n")}>{STATUS[t.status]?.[0] || t.status}</span></div>
        <p className="muted">{t.name}{t.code ? ` · รหัส ${t.code}` : ""} · สร้างเมื่อ {when(t.createdAt)}</p></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {sp.ok && <p className="note" role="status">บันทึกแล้ว</p>}
      <div className="kpis">
        <div className="kpi ink"><span className="muted sm">สมาชิกที่ใช้งาน</span><b>{n(active)}</b></div>
        <div className="kpi"><span className="muted sm">บัญชีทั้งหมด</span><b>{n(d.members.length)}</b></div>
        <div className="kpi"><span className="muted sm">รออนุมัติ</span><b>{n(d.pending.length)}</b></div>
        <div className="kpi"><span className="muted sm">ผู้ดูแล</span><b>{n(d.members.filter((m) => m.roles.length).length)}</b></div>
      </div>
      {me.role === "OWNER" && (
        <form action={statusAction} className="card stackv" aria-label="เปิดหรือปิดองค์กร">
          <h2 style={{ fontSize: 18 }}>{open ? "ปิดองค์กรชั่วคราว" : "เปิดองค์กรอีกครั้ง"}</h2>
          <p className="muted sm">{open ? "สมาชิกจะเข้าใช้งานไม่ได้และเห็นข้อความว่าปิดชั่วคราว ข้อมูลยังอยู่ครบ เปิดกลับได้ทุกเมื่อ" : `ปิดอยู่${t.reason ? `: ${t.reason}` : ""} เปิดแล้วสมาชิกเข้าได้ทันที`}</p>
          <input type="hidden" name="tid" value={t.id} /><input type="hidden" name="status" value={open ? "SUSPENDED" : "ACTIVE"} />
          {open && <label className="f">เหตุผล (บันทึกในประวัติ)<input className="t" name="reason" required maxLength={200} placeholder="เช่น ค้างชำระ หรือองค์กรขอปิด" /></label>}
          <div className="row"><button className={"btn " + (open ? "" : "pri")}>{open ? "ปิดองค์กร" : "เปิดองค์กร"}</button></div>
        </form>
      )}
      {d.pending.length > 0 && <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>รออนุมัติ</th><th>รุ่น</th><th>ส่งเมื่อ</th></tr></thead>
        <tbody>{d.pending.map((p, i) => <tr key={i}><td data-l="ชื่อ">{p.fn} {p.ln}</td><td data-l="รุ่น">{p.unit.split("-g").pop()}</td><td data-l="ส่งเมื่อ">{when(p.at)}</td></tr>)}</tbody></table></div></div>}
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>สมาชิก (ล่าสุด 300)</th><th>รุ่น</th><th>สถานะ</th><th>บทบาท</th><th>วิธีสมัคร</th><th>สมัครเมื่อ</th></tr></thead>
        <tbody>{d.members.map((m) => (
          <tr key={m.id}><td data-l="สมาชิก"><b>{m.fn} {m.ln}</b></td><td data-l="รุ่น">{m.gen || "-"}</td>
            <td data-l="สถานะ"><span className={"pill " + (m.status === "ACTIVE" ? "p-ok" : m.status === "PENDING" ? "p-wait" : "p-n")}>{m.status === "ACTIVE" ? "ใช้งาน" : m.status === "PENDING" ? "รออนุมัติ" : m.status}</span></td>
            <td data-l="บทบาท" className="sm">{m.roles.map(ROLE).join(", ") || "-"}</td><td data-l="วิธีสมัคร" className="sm">{m.method || "-"}</td><td data-l="สมัครเมื่อ" className="sm">{when(m.at)}</td></tr>
        ))}</tbody></table></div></div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>ประวัติในองค์กร (ล่าสุด 100)</th><th>เป้าหมาย</th><th>เวลา</th></tr></thead>
        <tbody>{d.audit.map((a, i) => <tr key={i}><td data-l="การกระทำ">{a.action}</td><td data-l="เป้าหมาย" className="sm">{a.target || "-"}</td><td data-l="เวลา" className="sm">{when(a.at)}</td></tr>)}</tbody></table></div></div>
      <p className="note">การเปิดดูหน้านี้ถูกบันทึกในประวัติการใช้งาน Console</p>
    </>
  );
}
