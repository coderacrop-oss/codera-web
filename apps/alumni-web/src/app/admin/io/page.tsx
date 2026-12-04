import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { rosterStats } from "@/server/roster";
import { genOf } from "@/server/rules";
import { RosterImport } from "./import";

export const metadata: Metadata = { title: "นำเข้าและส่งออก" };
export const dynamic = "force-dynamic";

export default async function IO() {
  const c = await requireAdmin("/admin/io");
  if (!c.owner) redirect("/admin");
  const w = allTerms(c.cfg), f = c.cfg.features;
  const [st, units] = await withTenant(c.tid, (tx) => Promise.all([rosterStats(tx, c.tid), tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } })]));
  return (
    <div className="stack">
      <div><Link href="/admin" className="sm">← ผู้ดูแล</Link><h1>นำเข้าและส่งออก Excel</h1></div>
      {f.excelImport && <section className="card stack"><h2>นำเข้ารายชื่อสำหรับยืนยันตัวตน</h2>
        <p className="sm">{w.alumni}ที่สมัครด้วยรหัสที่ตรงกับรายชื่อนี้เข้าใช้ได้ทันทีโดยไม่ต้องรออนุมัติ</p>
        <RosterImport tid={c.tid} />
        <p className="sm muted">ในระบบตอนนี้ {st.total.toLocaleString("th-TH")} รหัส{st.byGen.length ? " · " + st.byGen.slice(0, 12).map((g) => `${g.gen ? `${w.cohort} ${g.gen}` : "ไม่ระบุรุ่น"} ${g.n}`).join(", ") : ""}</p>
        {st.jobs.length > 0 && <ul className="list-plain sm">{st.jobs.map((j) => <li key={j.id}>{j.createdAt.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })} · {j.fileKey} · {j.ok}/{j.total} แถว</li>)}</ul>}
      </section>}
      {f.excelExport && <section className="card stack"><h2>ส่งออกรายชื่อ{w.member}</h2>
        <p className="sm muted">ไฟล์ .csv เปิดด้วย Excel ได้ การส่งออกทุกครั้งถูกบันทึกไว้ เก็บไฟล์ให้ปลอดภัยตาม PDPA</p>
        <form action="/api/export" method="get" className="row">
          <select name="gen" aria-label={w.cohort}><option value="">ทุก{w.cohort}</option>{units.map((u) => <option key={u.id} value={genOf(u.id)!}>{w.cohort} {genOf(u.id)}</option>)}</select>
          <select name="status" aria-label="สถานะ"><option value="">ทุกสถานะ</option><option value="ACTIVE">ใช้งาน</option><option value="PENDING">รออนุมัติ</option><option value="SUSPENDED">ระงับ</option></select>
          <button className="btn pri">ดาวน์โหลด</button>
        </form>
      </section>}
    </div>
  );
}
