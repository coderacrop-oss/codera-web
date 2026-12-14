import type { Metadata } from "next";
import { audit } from "@/server/platform";
import { requireConsole } from "../guard";
import { when } from "../labels";

export const metadata: Metadata = { title: "ประวัติการใช้งาน" };
export const dynamic = "force-dynamic";

const ACT: Record<string, string> = { "tenant:view": "เปิดดูองค์กร", "tenant:status": "เปลี่ยนสถานะองค์กร", "team:add": "เพิ่มคนในทีม", "team:disable": "ปิดสิทธิ์", "team:enable": "เปิดสิทธิ์", "team:bootstrap": "ผู้ใช้คนแรก" };

export default async function Audit() {
  const me = await requireConsole();
  const rows = await audit(me.id);
  return (
    <>
      <div><span className="eyebrow">AUDIT</span><h1>ประวัติ<em>การใช้งาน</em></h1><p className="muted">ทุกครั้งที่ทีมเปิดดูหรือแก้ข้อมูลขององค์กร (ล่าสุด 200 รายการ)</p></div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>เวลา</th><th>ใคร</th><th>ทำอะไร</th><th>องค์กร</th><th>รายละเอียด</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}><td data-l="เวลา" className="sm">{when(r.at)}</td><td data-l="ใคร">{r.who}</td><td data-l="ทำอะไร">{ACT[r.action] || r.action}</td>
            <td data-l="องค์กร">{r.tenantId || "-"}</td><td data-l="รายละเอียด" className="sm">{r.reason || ""}{r.diff ? ` ${JSON.stringify(r.diff)}` : ""}</td></tr>
        ))}</tbody></table></div></div>
    </>
  );
}
