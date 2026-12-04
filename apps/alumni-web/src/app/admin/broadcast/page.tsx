import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { APPROVAL_OVER, broadcastList, CHANNELS, GROUPS } from "@/server/broadcast";
import { mailOn } from "@/server/mail";
import { genOf } from "@/server/rules";
import { approveBroadcastAction, lineReady, sendBroadcastAction } from "./actions";

export const metadata: Metadata = { title: "บรอดแคสต์" };
export const dynamic = "force-dynamic";
const ST: Record<string, string> = { sent: "ส่งแล้ว", scheduled: "ตั้งเวลาไว้", approval: "รออนุมัติ" };
const DS: Record<string, string> = { sent: "ส่งแล้ว", queued: "รอส่ง", skipped: "ไม่ได้ยินยอม", failed: "ส่งไม่สำเร็จ" };

export default async function Broadcast({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/broadcast");
  if (!c.cfg.features.broadcast) redirect("/admin");
  const w = allTerms(c.cfg);
  const [list, units, st] = await Promise.all([
    withTenant(c.tid, (tx) => broadcastList(tx, c.tid, c.user.id, c.owner)),
    withTenant(c.tid, (tx) => tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } })),
    lineReady(c.tid),
  ]);
  const gens = c.owner ? units.map((u) => genOf(u.id)!) : c.leads;
  return (
    <div className="stack">
      <div><Link href="/admin" className="sm">← ผู้ดูแล</Link><h1>บรอดแคสต์</h1>
        <p className="muted sm">อีเมลส่งเฉพาะคนที่เปิดรับข่าวไว้ และทุกฉบับมีลิงก์เลิกรับ{!c.owner ? ` · คุณส่งได้ถึง${w.cohort} ${c.leads.join(", ")}` : ""}</p></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <form action={sendBroadcastAction} className="card stack">
        <h2>ข้อความใหม่</h2>
        <label htmlFor="subject">หัวข้อ *<input id="subject" name="subject" maxLength={80} required /></label>
        <label htmlFor="body">ข้อความ *<span className="hint">ใส่ {"{ชื่อ}"} หรือ {"{รุ่น}"} เพื่อแทนด้วยข้อมูลผู้รับในอีเมล</span><textarea id="body" name="body" rows={6} maxLength={3000} required /></label>
        <div className="grid2">
          <label htmlFor="btn">ข้อความปุ่ม<input id="btn" name="btn" maxLength={40} placeholder="เช่น ลงทะเบียน" /></label>
          <label htmlFor="link">ลิงก์ปุ่ม<input id="link" name="link" maxLength={300} placeholder="https://" /></label>
        </div>
        <fieldset className="stack-sm"><legend>ช่องทาง</legend><div className="row">
          {CHANNELS.map((ch) => <label key={ch} className="check"><input type="checkbox" name="ch" value={ch} defaultChecked={ch === "ในระบบ"} disabled={ch === "LINE" && !st.line} /> {ch}{ch === "LINE" && !st.line ? " (ยังไม่เชื่อม LINE OA)" : ch === "อีเมล" && !mailOn() ? " (เข้าคิวไว้ ส่งเมื่อเปิดใช้อีเมล)" : ""}</label>)}
        </div></fieldset>
        <fieldset className="stack-sm"><legend>ผู้รับ: {w.cohort} (ไม่เลือก = {c.owner ? "ทุกคน" : `ทุก${w.cohort}ที่ดูแล`})</legend>
          <div className="gens">{gens.map((g) => <label key={g} className="chip"><input type="checkbox" name="gen" value={g} /> {g}</label>)}</div></fieldset>
        {c.owner && <div className="grid2">
          <label htmlFor="grp">กลุ่ม<select id="grp" name="grp"><option value="">ทุกคน</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
          {c.cfg.orgLevels.length > 1 && <label htmlFor="room">{w.room}<input id="room" name="room" type="number" min={0} max={99} placeholder="ทุก" /></label>}
        </div>}
        <fieldset className="row"><legend className="sr">เวลาส่ง</legend>
          <label className="check"><input type="radio" name="when" value="now" defaultChecked /> ส่งเลย</label>
          <label className="check"><input type="radio" name="when" value="at" /> ตั้งเวลา</label>
          <input type="datetime-local" name="at" aria-label="เวลาส่ง (เวลาไทย)" />
        </fieldset>
        <p className="muted sm">ผู้รับเกิน {APPROVAL_OVER} คนต้องให้ผู้ดูแลสูงสุดอีกคนอนุมัติก่อนส่ง</p>
        <div className="row"><button className="btn pri">ส่ง</button><button className="btn" name="test" value="1" formNoValidate>ส่งอีเมลทดสอบถึงฉัน</button></div>
      </form>
      <section className="stack"><h2>ที่ส่งไปแล้ว</h2>
        {!list.length ? <p className="card muted">ยังไม่มี</p> : <ul className="list-plain stack-sm">{list.map((b) => (
          <li key={b.id} className="card stack-sm">
            <div className="row between"><b>{b.subject}</b><span className={"pill " + (b.status === "sent" ? "good" : "warn")}>{ST[b.status] || b.status}</span></div>
            <p className="muted sm">{b.channels.join(" · ")} · {b.recipients} คน · {(b.sentAt || b.scheduledAt || b.createdAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}
              {b.stats.length > 0 && " · " + b.stats.map((s) => `${s.ch} ${DS[s.st] || s.st} ${s.n}`).join(", ")}</p>
            {b.status === "approval" && c.owner && b.createdBy !== c.user.id && <form action={approveBroadcastAction}><input type="hidden" name="id" value={b.id} /><button className="btn pri sm">อนุมัติและส่ง</button></form>}
          </li>))}</ul>}
      </section>
    </div>
  );
}
