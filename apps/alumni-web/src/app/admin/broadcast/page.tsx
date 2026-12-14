import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { APPROVAL_OVER, broadcastList, CHANNELS, GROUPS } from "@/server/broadcast";
import { genOf } from "@/server/rules";
import { approveBroadcastAction, lineReady, sendBroadcastAction } from "./actions";
import { BcPreview } from "./preview";
import { Ic } from "@/components/icons";

export const metadata: Metadata = { title: "บรอดแคสต์" };
export const dynamic = "force-dynamic";
const ST: Record<string, string> = { sent: "ส่งแล้ว", scheduled: "ตั้งเวลาไว้", approval: "รออนุมัติ" };
const DS: Record<string, string> = { sent: "ส่งแล้ว", queued: "รอส่ง", skipped: "ไม่ได้ยินยอม", failed: "ส่งไม่สำเร็จ" };

export default async function Broadcast({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; new?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/broadcast");
  if (!c.cfg.features.broadcast) redirect("/admin");
  const w = allTerms(c.cfg);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const [list, units, st, kp] = await Promise.all([
    withTenant(c.tid, (tx) => broadcastList(tx, c.tid, c.user.id, c.owner)),
    withTenant(c.tid, (tx) => tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } })),
    lineReady(c.tid),
    withTenant(c.tid, async (tx) => {
      const [members, consents] = await Promise.all([
        tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null } }),
        tx.consentRecord.findMany({ where: { tenantId: c.tid, kind: "news" }, orderBy: { at: "desc" }, select: { userId: true, granted: true } }),
      ]);
      const seen = new Set<string>(); let yes = 0;
      for (const r of consents) { if (seen.has(r.userId)) continue; seen.add(r.userId); if (r.granted) yes++; }
      return { members, yes };
    }),
  ]);
  const sentMonth = list.filter((b) => b.status === "sent" && (b.sentAt || b.createdAt) >= monthStart).length;
  const waiting = list.filter((b) => b.status === "approval").length;
  const gens = c.owner ? units.map((u) => genOf(u.id)!) : c.leads;
  const fmt = (d: Date) => d.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
  const pill = (b: (typeof list)[number]) => b.status === "sent" ? <span className="pill p-ok">ส่งแล้ว</span> : b.status === "scheduled" ? <span className="pill p-n">ตั้งเวลา</span>
    : <span className="row" style={{ flexWrap: "nowrap" }}><span className="pill p-wait">รออนุมัติ</span>{c.owner && b.createdBy !== c.user.id && <form action={approveBroadcastAction}><input type="hidden" name="id" value={b.id} /><button className="btn sm pri">อนุมัติและส่ง</button></form>}</span>;
  if (!sp.new) return (
    <>
      <div className="row between"><div><h1>บรอด<em>แคสต์</em></h1><p className="muted sm" style={{ marginTop: 4 }}>ส่งข่าวถึง{w.member}ตาม{w.cohort}{c.cfg.orgLevels.length > 1 ? ` ${w.room}` : ""} หรือกลุ่ม ผ่านอีเมล LINE และแจ้งเตือนในระบบ{!c.owner ? ` · คุณส่งได้ถึง${w.cohort} ${c.leads.join(", ")}` : ""}</p></div>
        <Link className="btn pri" href="/admin/broadcast?new=1">+ สร้างบรอดแคสต์</Link></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <div className="kpis">
        <div className="kpi"><span className="sm muted">ยินยอมรับข่าว</span><b>{kp.yes.toLocaleString("th-TH")}</b><span className="sm muted">จาก {kp.members.toLocaleString("th-TH")} คน</span></div>
        <div className="kpi"><span className="sm muted">LINE OA</span><b>{st.line ? "เชื่อมแล้ว" : "ยังไม่เชื่อม"}</b>{!st.line && c.owner && <Link className="sm" href="/admin/settings">ตั้งค่า LINE OA</Link>}</div>
        <div className="kpi"><span className="sm muted">อีเมล</span><b>{st.mail ? "พร้อมส่ง" : "เข้าคิวไว้"}</b>{!st.mail && (c.owner ? <Link className="sm" href="/admin/settings">ตั้งค่าผู้ให้บริการอีเมล</Link> : <span className="sm muted">รอตั้งค่าผู้ให้บริการอีเมล</span>)}</div>
        <div className="kpi"><span className="sm muted">ส่งแล้วเดือนนี้</span><b>{sentMonth}</b><span className="sm muted">{waiting ? `รออนุมัติ ${waiting}` : "ข้อความ"}</span></div>
      </div>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>หัวข้อ</th><th>ผู้รับ</th><th>ช่องทาง</th><th>สถานะ</th><th>ผล</th></tr></thead>
        <tbody>{list.map((b) => <tr key={b.id}><td data-l="หัวข้อ"><b>{b.subject}</b></td><td data-l="ผู้รับ">{b.recipients.toLocaleString("th-TH")} คน</td><td data-l="ช่องทาง">{b.channels.join(" · ")}</td><td data-l="สถานะ">{pill(b)}</td>
          <td data-l="ผล">{b.stats.length ? b.stats.map((x) => `${x.ch} ${DS[x.st] || x.st} ${x.n}`).join(", ") : b.scheduledAt ? fmt(b.scheduledAt) : "–"}</td></tr>)}
          {!list.length && <tr><td colSpan={5} className="muted">ยังไม่มีบรอดแคสต์</td></tr>}</tbody></table></div></div>
      <p className="note">ส่งเฉพาะคนที่กดยินยอมรับข่าวสารไว้ ทุกข้อความมีลิงก์ยกเลิกรับข่าว ตาม PDPA · ข้อความที่ติ๊ก &quot;ในระบบ&quot; จะขึ้นที่หน้าแรกของ{w.member}</p>
    </>
  );
  return (
    <>
      <div className="row between"><div><span className="eyebrow">NEW BROADCAST</span><h1>สร้าง<em>บรอดแคสต์</em></h1></div><Link className="btn ghost" href="/admin/broadcast"><Ic n="x" />ยกเลิก</Link></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <form action={sendBroadcastAction} className="stackv" id="bcform">
        <div className="card stackv"><h2>1. ส่งถึงใคร</h2>
          <p className="fl">{w.cohort} (ไม่เลือก = {c.owner ? `ทุก${w.cohort}` : `ทุก${w.cohort}ที่ดูแล`})</p>
          <div className="row chips gens">{gens.map((g) => <label key={g} className="chip" style={{ cursor: "pointer" }}><input type="checkbox" name="gen" value={g} /> {w.cohort} {g}</label>)}</div>
          {c.owner && <div className="fg">
            {c.cfg.orgLevels.length > 1 && <label className="f" htmlFor="room">{w.room}<select className="t" id="room" name="room"><option value="">ทุก{w.room}</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{w.room} {i + 1}</option>)}</select></label>}
            <label className="f" htmlFor="grp">หรือส่งถึงกลุ่มพิเศษ<select className="t" id="grp" name="grp"><option value="">ไม่เลือก</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
          </div>}
          <div className="lock" style={{ background: "var(--green-tint)", color: "var(--ink)" }}><Ic n="users" /><span>ส่งเฉพาะคนในกลุ่มที่ยินยอมรับข่าวไว้ ระบบนับจำนวนจริงตอนส่ง</span></div>
        </div>
        <div className="card stackv"><h2>2. ข้อความ</h2>
          <div className="row">{CHANNELS.map((ch) => <label key={ch} className="chip" style={{ cursor: "pointer", ...(ch === "LINE" && !st.line ? { opacity: 0.5, cursor: "not-allowed" } : {}) }}>
            <input type="checkbox" name="ch" value={ch} defaultChecked={ch === "ในระบบ"} disabled={ch === "LINE" && !st.line} /> {ch === "ในระบบ" ? "แจ้งเตือนในระบบ" : ch}</label>)}</div>
          {!st.line && <p className="sm muted" style={{ margin: 0 }}>ช่อง LINE ใช้ได้เมื่อสมาคมเชื่อม LINE OA แล้ว ติดต่อทีม Codera เพื่อตั้งค่า</p>}
          {!st.mail && <p className="sm muted" style={{ margin: 0 }}>อีเมลจะเข้าคิวไว้ และส่งเมื่อเปิดใช้ผู้ให้บริการอีเมล</p>}
          <label className="f" htmlFor="subject">หัวข้อ<input className="t" id="subject" name="subject" maxLength={80} required placeholder="เช่น เชิญงานคืนสู่เหย้า 2570" /></label>
          <label className="f" htmlFor="body">ข้อความ<span className="h">ใส่ {"{ชื่อ}"} หรือ {"{รุ่น}"} ระบบจะแทนด้วยข้อมูลของผู้รับแต่ละคน</span><textarea className="t" id="body" name="body" maxLength={3000} required placeholder="สวัสดี {ชื่อ} รุ่น {รุ่น} ..." /></label>
          <div className="fg"><label className="f" htmlFor="btn">ปุ่มในข้อความ (ไม่ใส่ก็ได้)<input className="t" id="btn" name="btn" maxLength={40} placeholder="เช่น ลงทะเบียน" /></label>
            <label className="f" htmlFor="link">ลิงก์ของปุ่ม<input className="t" id="link" name="link" maxLength={300} placeholder="https://" /></label></div>
          <div><p className="b sm" style={{ marginBottom: 6 }}>ตัวอย่างที่ {c.member.firstName} จะเห็น</p><BcPreview first={c.member.firstName} gen={String(c.gen ?? "")} img="/img/hero.jpg" /></div>
        </div>
        <div className="card stackv"><h2>3. ส่งเมื่อไร</h2>
          <div className="row"><label className="chip" style={{ cursor: "pointer" }}><input type="radio" name="when" value="now" defaultChecked /> ส่งทันที</label>
            <label className="chip" style={{ cursor: "pointer" }}><input type="radio" name="when" value="at" /> ตั้งเวลา</label>
            <input className="t" type="datetime-local" name="at" aria-label="เวลาส่ง (เวลาไทย)" style={{ maxWidth: 240 }} /></div>
          <p className="note">ส่งเกิน {APPROVAL_OVER} คนต้องให้ผู้ดูแลอีกคนอนุมัติก่อน ระบบทยอยส่งตามโควตาของอีเมลและ LINE OA</p>
          <div className="row bcact"><button className="btn" name="test" value="1" formNoValidate>ส่งทดสอบถึงตัวเอง</button><button className="btn pri">ตรวจแล้ว ส่งเลย</button></div>
        </div>
      </form>
    </>
  );
}
