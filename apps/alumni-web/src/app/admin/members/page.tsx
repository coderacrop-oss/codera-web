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
  return (
    <div className="stack">
      <div><span className="eyebrow">ADMIN</span><h1>{w.member}ทั้งหมด</h1></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <form className="search" role="search">
        <input name="q" defaultValue={sp.q} placeholder="ค้นหาชื่อ" aria-label="ค้นหาชื่อ" />
        <select name="st" defaultValue={sp.st || ""} aria-label="สถานะ"><option value="">ทุกสถานะ</option>{Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn pri">ค้นหา</button>
      </form>
      <p className="muted sm">{list.length} คน</p>
      <div className="tblwrap card flush"><table className="tbl">
        <thead><tr><th scope="col">{w.member}</th><th scope="col">{w.cohort}</th><th scope="col">สถานะ</th><th scope="col">จัดการ</th></tr></thead>
        <tbody>{list.map((m) => {
          const self = m.id === c.member.id, lead = m.roles.includes("UNIT_ADMIN");
          return (
            <tr key={m.id} className="admin-row">
              <td><Link href={`/m/${m.id}`}><b>{m.name}</b></Link>{m.roles.includes("OWNER") && <span className="pill">ผู้ดูแลสูงสุด</span>}{lead && <span className="pill good">{w.cohortLead}</span>}
                <span className="muted sm" style={{ display: "block" }}>{m.email}{m.sid ? ` · รหัส ${m.sid}` : ""}</span></td>
              <td>{m.gen ?? "-"}</td>
              <td><span className={"pill " + (m.status === "ACTIVE" ? "good" : "warn")}>{ST[m.status] || m.status}</span></td>
              <td>{self ? <span className="muted sm">บัญชีของคุณ</span> : <div className="row acts">
                {m.status === "ACTIVE" && m.gen && <form action={setLeaderAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="gen" value={m.gen} /><input type="hidden" name="back" value={back} />
                  <button className="btn sm" name="on" value={lead ? "0" : "1"}>{lead ? `ถอน${w.cohortLead}` : `ตั้งเป็น${w.cohortLead}`}</button></form>}
                <form action={memberAdminAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} />
                  <button className="btn sm" name="op" value={m.status === "SUSPENDED" ? "activate" : "suspend"}>{m.status === "SUSPENDED" ? "เปิดใช้" : "ระงับ"}</button></form>
                <form action={memberAdminAction} className="row"><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="op" value="setGen" />
                  <select name="gen" defaultValue={m.gen ?? ""} aria-label={`ย้าย${w.cohort}ของ ${m.name}`}>{gens.map((g) => <option key={g} value={g}>{w.cohort} {g}</option>)}</select><button className="btn sm">ย้าย</button></form>
                <form action={memberAdminAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="back" value={back} />
                  <button className="btn danger sm" name="op" value="remove">นำออก</button></form>
              </div>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
    </div>
  );
}
