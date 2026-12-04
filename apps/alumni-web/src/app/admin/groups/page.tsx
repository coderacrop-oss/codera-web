import type { Metadata } from "next";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { memberGen } from "@/server/members";
import { genOf } from "@/server/rules";
import { hasRooms } from "@/server/shell";

export const metadata: Metadata = { title: "รุ่นและกลุ่ม" };
export const dynamic = "force-dynamic";

export default async function Groups() {
  const c = await requireAdmin("/admin/groups");
  const w = allTerms(c.cfg), rooms = hasRooms(c.cfg);
  const [units, ms] = await withTenant(c.tid, (tx) => Promise.all([
    tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true, meta: true }, orderBy: { sort: "desc" } }),
    tx.member.findMany({ where: { tenantId: c.tid, deletedAt: null, status: { in: ["ACTIVE", "PENDING"] } }, select: { extra: true } }),
  ]));
  const rows = units.map((u) => {
    const g = genOf(u.id)!;
    const inGen = ms.filter((m) => memberGen(m) === g);
    const rs = new Set(inGen.map((m) => Number((m.extra as Record<string, unknown>)?.room)).filter(Boolean));
    return { g, year: Number((u.meta as Record<string, unknown> | null)?.gradYear) || null, rooms: rs.size, n: inGen.length };
  }).filter((r) => c.owner || c.leads.includes(r.g));
  return (
    <>
      <div className="row between"><h1>{w.cohort}และกลุ่ม</h1><Link className="btn sm" href="/org">ดูแผนผัง</Link></div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>{w.cohort}</th><th>ปีที่จบ</th>{rooms && <th>จำนวน{w.room}</th>}<th>{w.member}</th><th></th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.g}><td data-l={w.cohort}><b>{w.cohort} {r.g}</b></td><td data-l="ปีที่จบ">{r.year ?? "-"}</td>{rooms && <td data-l={`จำนวน${w.room}`}>{r.rooms}</td>}<td data-l={w.member}>{r.n}</td>
            <td><Link className="btn sm" href={`/org/${r.g}`}>แก้ไข</Link></td></tr>))}
          {!rows.length && <tr><td colSpan={5} className="muted">ยังไม่มี{w.cohort}</td></tr>}</tbody></table></div></div>
      <p className="note">เพิ่ม{w.cohort}ใหม่ผ่านไฟล์ตั้งค่าสมาคม หรือให้{w.alumni}สมัครด้วย{w.cohort}ใหม่</p>
    </>
  );
}
