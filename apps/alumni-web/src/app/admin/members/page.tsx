import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { adminMembers } from "@/server/org";
import { genOf } from "@/server/rules";
import { setLeaderAction } from "@/app/org/actions";
import { memberAdminAction } from "./actions";
import { Avatar } from "@/components/avatar";
import { hasRooms } from "@/server/shell";

export const metadata: Metadata = { title: "สมาชิกทั้งหมด" };
export const dynamic = "force-dynamic";
const ST: Record<string, string> = { ACTIVE: "ใช้งาน", PENDING: "รออนุมัติ", SUSPENDED: "ระงับ" };

export default async function Members({ searchParams }: { searchParams: Promise<{ q?: string; st?: string; ok?: string; e?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/members");
  if (!c.owner) redirect("/admin");
  const w = allTerms(c.cfg);
  const [list, units] = await withTenant(c.tid, (tx) => Promise.all([adminMembers(tx, c.tid, sp.q || "", sp.st || ""),
    tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } })]));
  const gens = units.map((u) => genOf(u.id)!);
  const back = "/admin/members?" + new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.st ? { st: sp.st } : {}) });
  const rooms = hasRooms(c.cfg);
  const PILL: Record<string, string> = { ACTIVE: "p-ok", PENDING: "p-wait", SUSPENDED: "p-bad" };
  return (
    <>
      <div className="row between"><h1>จัดการ{w.member}</h1><Link className="btn pri sm" href="/admin/io">+ เพิ่ม{w.member}</Link></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <form className="row" role="search" style={{ flexWrap: "nowrap" }}>
        <input className="t" name="q" defaultValue={sp.q} placeholder="ค้นหาชื่อ" aria-label={`ค้นหา${w.member}`} />
        <select className="t" name="st" defaultValue={sp.st || ""} aria-label="สถานะ" style={{ maxWidth: 160 }}><option value="">ทุกสถานะ</option>{Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn sm">ค้นหา</button>
      </form>
      <div className="card flush"><div className="scroll"><table className="stack">
        <thead><tr><th>ชื่อ</th><th>{w.cohort}{rooms ? ` / ${w.room}` : ""}</th><th>บริษัท</th><th>สถานะ</th><th></th></tr></thead>
        <tbody>{list.map((m) => {
          const self = m.id === c.member.id, lead = m.roles.includes("UNIT_ADMIN");
          return (
            <tr key={m.id} className="admin-row">
              <td data-l="ชื่อ"><span className="row" style={{ flexWrap: "nowrap" }}><Avatar name={m.name} src={m.avatar} size={32} /><span><b>{m.name}</b>{m.roles.includes("OWNER") && <> <span className="pill p-ok">ผู้ดูแลสูงสุด</span></>}{lead && <> <span className="pill p-n">{w.cohortLead}</span></>}
                <span className="muted sm" style={{ display: "block" }}>{m.email}{m.sid ? ` · รหัส ${m.sid}` : ""}</span></span></span></td>
              <td data-l={w.cohort}>{m.gen ?? "-"}{rooms ? ` / ${m.room ?? "-"}` : ""}</td>
              <td data-l="บริษัท">{m.company}</td>
              <td data-l="สถานะ"><span className={"pill " + (PILL[m.status] || "p-n")}>{ST[m.status] || m.status}</span></td>
              <td data-l="">{self ? <span className="muted sm">บัญชีของคุณ</span> : <span className="row" style={{ flexWrap: "nowrap" }}>
                {m.status === "PENDING" && <Link className="btn sm pri" href="/admin/approvals">อนุมัติ</Link>}
                <form action={memberAdminAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} />
                  <button className={m.status === "SUSPENDED" ? "btn sm" : "btn sm danger"} name="op" value={m.status === "SUSPENDED" ? "activate" : "suspend"}>{m.status === "SUSPENDED" ? "เปิดใช้" : "ระงับ"}</button></form>
                <Link className="btn sm ghost" href={`/m/${m.id}`}>ดู</Link>
                <details className="more"><summary className="btn sm ghost" aria-label={`ตัวเลือกเพิ่มเติมของ ${m.name}`}>⋯</summary><div className="menu card stackv">
                  {m.status === "ACTIVE" && m.gen && <form action={setLeaderAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="gen" value={m.gen} /><input type="hidden" name="back" value={back} />
                    <button className="btn sm wfull" name="on" value={lead ? "0" : "1"}>{lead ? `ถอน${w.cohortLead}` : `ตั้งเป็น${w.cohortLead}`}</button></form>}
                  <form action={memberAdminAction} className="row" style={{ flexWrap: "nowrap" }}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="op" value="setGen" />
                    <select className="t" name="gen" defaultValue={m.gen ?? ""} aria-label={`ย้าย${w.cohort}ของ ${m.name}`}>{gens.map((g) => <option key={g} value={g}>{w.cohort} {g}</option>)}</select><button className="btn sm">ย้าย</button></form>
                  <form action={memberAdminAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} />
                    <button className="btn danger sm wfull" name="op" value="remove">นำออกจากทำเนียบ</button></form>
                </div></details>
              </span>}</td>
            </tr>
          );
        })}</tbody>
      </table></div></div>
      <p className="note">แสดง {list.length} คน{list.length >= 500 ? " (500 คนแรก ใช้ช่องค้นหาเพื่อหาคนที่เหลือ)" : ""}</p>
    </>
  );
}
