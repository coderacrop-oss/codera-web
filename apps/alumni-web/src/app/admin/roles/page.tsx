import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { genOf } from "@/server/rules";

export const metadata: Metadata = { title: "สิทธิ์ผู้ดูแล" };
export const dynamic = "force-dynamic";

const ROLE: Record<string, [string, string, string]> = {
  OWNER: ["ผู้ดูแลสูงสุด", "p-ok", "ทุกอย่าง รวมกำหนดสิทธิ์"],
  DATA_ADMIN: ["ผู้ดูแลข้อมูล", "p-wait", "อนุมัติ แก้ไข ระงับ นำเข้า ส่งออก"],
  FINANCE: ["ผู้ดูแลการเงิน", "p-n", "ตรวจสลิป ออกใบเสร็จ ส่งออกบัญชี"],
  UNIT_ADMIN: ["", "p-n", ""],
};

export default async function Roles() {
  const c = await requireAdmin("/admin/roles");
  if (!c.owner) redirect("/admin");
  const w = allTerms(c.cfg);
  const [roles, ms] = await withTenant(c.tid, async (tx) => {
    const rs = await tx.adminRole.findMany({ where: { tenantId: c.tid }, select: { id: true, userId: true, role: true, unitId: true }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
    const ms = await tx.member.findMany({ where: { tenantId: c.tid, userId: { in: rs.map((r) => r.userId) } }, select: { id: true, userId: true, firstName: true, lastName: true } });
    return [rs, ms] as const;
  });
  return (
    <>
      <div className="row between"><h1>สิทธิ์ผู้ดูแล</h1><Link className="btn pri sm" href="/admin/members">+ เพิ่มผู้ดูแล</Link></div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>ผู้ดูแล</th><th>บทบาท</th><th>ขอบเขต</th><th>ทำได้</th></tr></thead>
        <tbody>{roles.map((r) => {
          const m = ms.find((x) => x.userId === r.userId);
          const [label, pill, can] = ROLE[r.role];
          const g = genOf(r.unitId);
          return (
            <tr key={r.id}><td data-l="ผู้ดูแล"><b>{m ? <Link href={`/m/${m.id}`}>{m.firstName} {m.lastName}</Link> : "บัญชีที่ยังไม่มีโปรไฟล์"}</b></td>
              <td data-l="บทบาท"><span className={"pill " + pill}>{r.role === "UNIT_ADMIN" ? w.cohortLead : label}</span></td>
              <td data-l="ขอบเขต">{g ? `${w.cohort} ${g}` : "ทั้งระบบ"}</td>
              <td data-l="ทำได้">{r.role === "UNIT_ADMIN" ? `อนุมัติ${w.member}ใน${w.cohort}ตัวเอง` : can}</td></tr>
          );
        })}</tbody></table></div></div>
      <p className="note">แต่งตั้ง{w.cohortLead}ได้จากเมนูในหน้าจัดการ{w.member} บทบาทระดับระบบตั้งโดยทีม Codera</p>
    </>
  );
}
