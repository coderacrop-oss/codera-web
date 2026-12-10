import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { rosterStats } from "@/server/roster";
import { genOf } from "@/server/rules";
import { Ic } from "@/components/icons";
import { RosterImport } from "./import";
import { LinkMaker } from "./links";

export const metadata: Metadata = { title: "นำเข้าและส่งออก" };
export const dynamic = "force-dynamic";

export default async function IO() {
  const c = await requireAdmin("/admin/io");
  if (!c.owner) redirect("/admin");
  const w = allTerms(c.cfg), f = c.cfg.features;
  const [st, units] = await withTenant(c.tid, (tx) => Promise.all([rosterStats(tx, c.tid), tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } })]));
  return (
    <>
      <h1>นำเข้าและส่งออก Excel</h1>
      {f.excelImport && <div className="card stackv"><h2>นำเข้ารายชื่อสำหรับยืนยันตัวตน</h2>
        <div className="steps"><div className="on"><b>อัปโหลดไฟล์</b><span className="sm muted">.csv จาก Excel</span></div><div><b>แปลงรหัสในเครื่อง</b><span className="sm muted">ไม่ส่งรหัสจริงออกไป</span></div><div><b>ตรวจและยืนยัน</b><span className="sm muted">แจ้งแถวซ้ำและแถวผิด</span></div></div>
        <RosterImport tid={c.tid} />
        <p className="note">{w.alumni}ที่สมัครด้วยรหัสที่ตรงกับรายชื่อนี้เข้าใช้ได้ทันที · ในระบบตอนนี้ {st.total.toLocaleString("th-TH")} รหัส{st.byGen.length ? " · " + st.byGen.slice(0, 12).map((g) => `${g.gen ? `${w.cohort} ${g.gen}` : "ไม่ระบุรุ่น"} ${g.n}`).join(", ") : ""}</p>
        {st.jobs.length > 0 && <ul className="list-plain sm muted">{st.jobs.map((j) => <li key={j.id}>{j.createdAt.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })} · {j.fileKey} · {j.ok}/{j.total} แถว</li>)}</ul>}
      </div>}
      <div className="card stackv"><h2>ลิงก์ส่วนตัว 1 คน 1 ลิงก์</h2>
        <p className="sm muted" style={{ marginTop: -6 }}>ส่งทาง LINE หรืออีเมลให้แต่ละคน กดแล้วเข้า community นี้ได้เลยโดยไม่ต้องรู้รหัสองค์กร แต่ยังต้องใส่รหัสของตัวเองให้ตรง ลิงก์ที่ถูกส่งต่อจึงใช้แทนกันไม่ได้ และรหัสหนึ่งสมัครได้บัญชีเดียว</p>
        <LinkMaker tid={c.tid} />
      </div>
      {f.excelExport && <form action="/api/export" method="get" className="card stackv"><h2>ส่งออกรายชื่อ</h2>
        <div className="fg">
          <label className="f">{w.cohort}<select className="t" name="gen"><option value="">ทุก{w.cohort}</option>{units.map((u) => <option key={u.id} value={genOf(u.id)!}>{w.cohort} {genOf(u.id)}</option>)}</select></label>
          <label className="f">สถานะ<select className="t" name="status"><option value="">ทุกสถานะ</option><option value="ACTIVE">ใช้งาน</option><option value="PENDING">รอตรวจ</option><option value="SUSPENDED">ระงับ</option></select></label>
        </div>
        <button className="btn ink" style={{ justifySelf: "start" }}><Ic n="down" size={16} />ส่งออก Excel</button>
        <p className="note">ไฟล์ .csv เปิดด้วย Excel ได้ การส่งออกทุกครั้งถูกบันทึกไว้ เก็บไฟล์ให้ปลอดภัยตาม PDPA</p>
      </form>}
    </>
  );
}
