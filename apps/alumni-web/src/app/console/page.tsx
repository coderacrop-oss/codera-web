import type { Metadata } from "next";
import Link from "next/link";
import { SUPABASE_KEY, SUPABASE_URL, testAuthOn } from "@/server/auth";
import { consoleUser, overview } from "@/server/platform";
import { GoogleButton } from "../login/google";
import { testSignIn } from "../login/actions";
import { STATUS, n } from "./labels";

export const metadata: Metadata = { title: "องค์กรทั้งหมด" };
export const dynamic = "force-dynamic";


export default async function ConsoleHome() {
  const { me, email, disabled } = await consoleUser();
  if (!me) return (
    <div className="narrow stack" style={{ maxWidth: 480 }}>
      <div><span className="eyebrow">PLATFORM CONSOLE</span><h1>เข้าสู่ Console</h1>
        <p className="muted">สำหรับทีม Codera ดูและจัดการทุกองค์กรในที่เดียว</p></div>
      {email ? <p className="err" role="alert">{disabled ? "บัญชีนี้ถูกปิดการเข้า Console แล้ว" : `${email} ยังไม่มีสิทธิ์เข้า Console`} ให้เจ้าของ Console เพิ่มอีเมลนี้ในทีมก่อน</p>
        : <div className="card stackv"><GoogleButton url={SUPABASE_URL} anonKey={SUPABASE_KEY} next="/console" /></div>}
      {testAuthOn() && !email && (
        <form action={testSignIn} className="card stackv" aria-label="เข้าสู่ระบบทดสอบ">
          <p className="sm"><b>โหมดทดสอบ</b> ใช้ได้เฉพาะเครื่องพัฒนา</p>
          <input type="hidden" name="next" value="/console" />
          <label className="f">อีเมล<input className="t" name="email" type="email" required /></label>
          <button className="btn">เข้าแบบทดสอบ</button>
        </form>
      )}
    </div>
  );
  const ts = await overview(me.id);
  const sum = ts.reduce((a, t) => ({ active: a.active + t.active, pending: a.pending + t.pending, open: a.open + (t.status === "ACTIVE" ? 1 : 0) }), { active: 0, pending: 0, open: 0 });
  return (
    <>
      <div><span className="eyebrow">ORGANISATIONS</span><h1>องค์กร<em>ทั้งหมด</em></h1></div>
      <div className="kpis">
        <div className="kpi ink"><span className="muted sm">องค์กร</span><b>{n(ts.length)}</b><span className="sm muted">เปิดอยู่ {n(sum.open)}</span></div>
        <div className="kpi"><span className="muted sm">สมาชิกที่ใช้งาน</span><b>{n(sum.active)}</b></div>
        <div className="kpi"><span className="muted sm">คำขอรออนุมัติ</span><b>{n(sum.pending)}</b></div>
        <div className="kpi"><span className="muted sm">บทบาทของคุณ</span><b>{me.role === "OWNER" ? "เจ้าของ" : "นักพัฒนา"}</b></div>
      </div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>องค์กร</th><th>สถานะ</th><th>สมาชิก</th><th>รออนุมัติ</th><th>รายชื่อนำเข้า</th><th>โดเมน</th><th></th></tr></thead>
        <tbody>{ts.map((t) => (
          <tr key={t.id}>
            <td data-l="องค์กร"><b>{t.short || t.name}</b><br /><span className="sm muted">{t.code ? `รหัส ${t.code} · ` : ""}{t.name}</span></td>
            <td data-l="สถานะ"><span className={"pill " + (STATUS[t.status]?.[1] || "p-n")}>{STATUS[t.status]?.[0] || t.status}</span>{t.owners === 0 && <><br /><span className="sm muted">ยังไม่มีเจ้าของ</span></>}</td>
            <td data-l="สมาชิก">{n(t.active)}</td>
            <td data-l="รออนุมัติ">{t.pending ? <b>{n(t.pending)}</b> : "0"}</td>
            <td data-l="รายชื่อนำเข้า">{n(t.roster)}</td>
            <td data-l="โดเมน" className="sm">{t.domains.length ? t.domains.join(", ") : <span className="muted">เข้าผ่านรหัสองค์กร</span>}</td>
            <td><Link className="btn sm" href={`/console/t/${encodeURIComponent(t.id)}`}>ดู</Link></td>
          </tr>
        ))}</tbody></table></div></div>
      <div className="card stackv">
        <h2 style={{ fontSize: 18 }}>เพิ่มองค์กรใหม่</h2>
        <p className="muted">หน้าตา เมนู และรูปแบบรหัสขององค์กรเก็บเป็นไฟล์ในโค้ด เพื่อให้ตรวจก่อนขึ้นจริงได้ การเพิ่มองค์กรจึงทำผ่านทีมพัฒนา: ส่งชื่อองค์กร รหัสองค์กร อีเมลเจ้าของคนแรก และรายชื่อรุ่นให้ทีม แล้วองค์กรจะขึ้นในตารางนี้หลังเปิดใช้</p>
      </div>
    </>
  );
}
