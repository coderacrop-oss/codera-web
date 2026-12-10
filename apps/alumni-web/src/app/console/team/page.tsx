import type { Metadata } from "next";
import { team } from "@/server/platform";
import { requireConsole } from "../guard";
import { teamAddAction, teamToggleAction } from "../actions";
import { when } from "../labels";

export const metadata: Metadata = { title: "ทีม Console" };
export const dynamic = "force-dynamic";

export default async function Team({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const me = await requireConsole();
  const [rows, sp] = await Promise.all([team(me.id), searchParams]);
  const owner = me.role === "OWNER";
  return (
    <>
      <div><span className="eyebrow">TEAM</span><h1>ทีม <em>Console</em></h1><p className="muted">คนที่เข้า Console ได้ เข้าด้วยบัญชี Google ของอีเมลที่อยู่ในรายการนี้</p></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {sp.ok && <p className="note" role="status">เพิ่มแล้ว</p>}
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>ชื่อ</th><th>อีเมล</th><th>บทบาท</th><th>เข้าล่าสุด</th><th></th></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id}><td data-l="ชื่อ"><b>{u.name}</b>{u.disabled && <> <span className="pill p-n">ปิดอยู่</span></>}</td><td data-l="อีเมล">{u.email}</td>
            <td data-l="บทบาท"><span className={"pill " + (u.role === "OWNER" ? "p-ok" : "p-n")}>{u.role === "OWNER" ? "เจ้าของ" : "นักพัฒนา"}</span></td>
            <td data-l="เข้าล่าสุด" className="sm">{when(u.lastLoginAt)}</td>
            <td>{owner && u.id !== me.id && <form action={teamToggleAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="disable" value={u.disabled ? "0" : "1"} /><button className="btn sm">{u.disabled ? "เปิดสิทธิ์" : "ปิดสิทธิ์"}</button></form>}</td></tr>
        ))}</tbody></table></div></div>
      {owner && (
        <form action={teamAddAction} className="card stackv" aria-label="เพิ่มคนในทีม">
          <h2 style={{ fontSize: 18 }}>เพิ่มคนในทีม</h2>
          <div className="fg"><label className="f">อีเมล Google<input className="t" name="email" type="email" required /></label><label className="f">ชื่อ<input className="t" name="name" maxLength={80} /></label></div>
          <label className="f">บทบาท<select className="t" name="role" defaultValue="DEVELOPER"><option value="DEVELOPER">นักพัฒนา: ดูข้อมูลได้ แก้ไม่ได้</option><option value="OWNER">เจ้าของ: เปิดปิดองค์กร และจัดการทีม</option></select></label>
          <div className="row"><button className="btn pri">เพิ่ม</button></div>
        </form>
      )}
    </>
  );
}
