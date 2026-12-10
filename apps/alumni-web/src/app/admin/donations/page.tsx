import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { campaigns, pledgesForOwner, thDate } from "@/server/donation";
import { Ic } from "@/components/icons";
import { closeCampaignAction, confirmPaymentAction, createCampaignAction, eDonationAction, eDonationDoneAction } from "./actions";
import { eDonationQueue } from "@/server/edonation";

export const metadata: Metadata = { title: "บริจาคและใบเสร็จ" };
export const dynamic = "force-dynamic";
const baht = (n: number) => n.toLocaleString("th-TH") + " บาท";

export default async function Donations({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; new?: string; cp?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/donations");
  if (!c.owner || !c.cfg.features.donation) redirect("/admin");
  const w = allTerms(c.cfg);
  const [cps, ps, edq] = await withTenant(c.tid, (tx) => Promise.all([campaigns(tx, c.tid), pledgesForOwner(tx, c.tid), eDonationQueue(tx, c.tid)]));
  const edOk = edq.filter((r) => !r.problem);
  const tax = <div className="lock"><Ic n="shield" /><span>ผู้รับใบเสร็จ: {c.cfg.finance?.legalName || c.cfg.name.th} · ข้อมูลภาษีตั้งค่าโดยทีม Codera ในไฟล์ตั้งค่าสมาคม</span></div>;
  const head = (
    <div className="row between"><div><h1>แคมเปญ<em>{w.donate}</em></h1><p className="muted sm" style={{ marginTop: 4 }}>รับ{w.donate}และสปอนเซอร์ ออกใบเสร็จ และติดตามการบันทึก e-Donation</p></div>
      <Link className="btn pri" href="/admin/donations?new=1">+ สร้างแคมเปญ</Link></div>
  );
  if (sp.new) return (
    <>
      <div className="row between"><div><span className="eyebrow">NEW CAMPAIGN</span><h1>สร้าง<em>แคมเปญ</em></h1></div><Link className="btn ghost" href="/admin/donations"><Ic n="x" />ยกเลิก</Link></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <form action={createCampaignAction} className="card stackv">
        <label className="f" htmlFor="cp-name">ชื่อแคมเปญ<input className="t" id="cp-name" name="name" maxLength={120} required placeholder="เช่น ทุนอาหารกลางวันน้อง ม.1" /></label>
        <div><p className="fl" style={{ marginBottom: 8 }}>ประเภท</p><div className="cg">
          <label className="chip"><input type="radio" name="kind" value="donation" defaultChecked /> บริจาค</label><label className="chip"><input type="radio" name="kind" value="sponsor" /> สปอนเซอร์</label></div>
          <p className="note" style={{ marginTop: 6 }}>บริจาค ออกใบเสร็จรับเงินบริจาค · สปอนเซอร์ ออกใบแจ้งหนี้และใบกำกับภาษี (ถ้าสมาคมจด VAT)</p></div>
        <div className="fg"><label className="f" htmlFor="cp-goal">เป้าหมาย (บาท)<input className="t" id="cp-goal" name="goal" inputMode="numeric" required /></label>
          <label className="f" htmlFor="cp-end">วันปิดรับ<input className="t" id="cp-end" name="end" type="date" required /></label></div>
        <label className="f" htmlFor="cp-detail">รายละเอียด<textarea className="t" id="cp-detail" name="detail" maxLength={2000} placeholder="เงินนำไปใช้ทำอะไร" /></label>
        <div className="row bcact"><button className="btn pri">สร้างแคมเปญ</button></div>
      </form>
    </>
  );
  const cur = cps.find((x) => x.id === sp.cp) || cps.find((x) => x.open) || cps[0];
  const rows = cur ? ps.filter((p) => p.campaignId === cur.id) : ps;
  const pct = cur ? Math.min(100, Math.round((cur.got / cur.goal) * 100)) : 0;
  const pp = ps.filter((p) => p.method === "promptpay").length;
  return (
    <>
      {head}
      {!c.cfg.finance?.legalName && <p className="err sm">ยังไม่ได้ตั้งชื่อนิติบุคคลและที่อยู่สำหรับใบเสร็จ (finance ในไฟล์ตั้งค่าสมาคม) ใบเสร็จจะใช้ชื่อสมาคมแทน</p>}
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {cps.length > 0 && <div className="row chips">{cps.map((x) => <Link key={x.id} className="chip" aria-pressed={cur?.id === x.id} href={`/admin/donations?cp=${x.id}`}>{x.name}</Link>)}</div>}
      {cur && <div className="card stackv"><div className="row between"><span className={"pill " + (cur.kind === "sponsor" ? "p-n" : "p-ok")}>{cur.kind === "sponsor" ? "สปอนเซอร์" : "บริจาค"}</span><span className="sm muted">{cur.open ? `ปิด ${thDate(cur.endsAt)}` : "ปิดแล้ว"}</span></div>
        <h2 style={{ fontSize: 24 }}>{cur.name}</h2>
        <div><div className="row between" style={{ alignItems: "flex-end" }}><span><b className="big" style={{ fontSize: 34 }}>{cur.got.toLocaleString("th-TH")}</b> <span className="muted">บาท</span></span><span className="sm muted">เป้า {cur.goal.toLocaleString("th-TH")} · {pct}%</span></div>
          <div className="meter" style={{ marginTop: 8, height: 10 }}><i style={{ width: `${pct}%`, background: "var(--green-ink)" }} /></div><p className="sm muted" style={{ marginTop: 6 }}>{cur.people} ผู้{cur.kind === "sponsor" ? "สนับสนุน" : "บริจาค"}</p></div>
        <div className="row">{c.cfg.features.broadcast && <Link className="btn" href="/admin/broadcast?new=1"><Ic n="mail" />ส่งข่าวถึง{w.member}</Link>}
          {cur.open && <form action={closeCampaignAction}><input type="hidden" name="id" value={cur.id} /><button className="btn ghost">ปิดรับ</button></form>}</div></div>}
      <div className="kpis">
        <div className="kpi"><span className="sm muted">รอตรวจสลิป</span><b>{ps.filter((p) => !p.confirmed).length}</b></div>
        <div className="kpi"><span className="sm muted">ใบเสร็จที่ออกแล้ว</span><b>{ps.filter((p) => p.doc).length}</b></div>
        <div className="kpi"><span className="sm muted">รอบันทึก e-Donation</span><b>{ps.filter((p) => p.doc && p.wantsTax && p.kind !== "sponsor" && p.eDonation !== "recorded").length}</b><span className="sm muted">ส่งภายในวันที่ 5 ของเดือนถัดไป</span></div>
        <div className="kpi"><span className="sm muted">ผ่าน PromptPay</span><b>{ps.length ? Math.round((pp / ps.length) * 100) : 0}%</b></div>
      </div>
      {!!edq.length && (
        <section className="card stackv edon" aria-label="ส่งข้อมูล e-Donation">
          <div className="row between"><div><h3 style={{ margin: 0 }}>ส่งข้อมูลเข้า e-Donation ของกรมสรรพากร</h3>
            <p className="sm muted" style={{ margin: "4px 0 0" }}>ดาวน์โหลดไฟล์ แล้วอัปโหลดในเว็บ e-Donation ของกรมสรรพากร (เมนูบันทึกข้อมูลการรับบริจาค · Upload) กรมฯ รับข้อมูลถึงวันที่ 5 ของเดือนถัดจากเดือนที่รับบริจาค</p></div>
            {!!edOk.length && <a className="btn pri" id="edon-file" href="/api/edonation" download><Ic n="down" />ดาวน์โหลดไฟล์ ({edOk.length} รายการ)</a>}</div>
          <div className="scroll"><table className="stack"><thead><tr><th>ใบเสร็จ</th><th>ผู้{w.donate}</th><th>ยอด (บาท)</th><th>วันที่รับ</th><th>ส่งได้ถึง</th><th>สถานะ</th></tr></thead>
            <tbody>{edq.map((r) => (
              <tr key={r.docId} className="edrow">
                <td data-l="ใบเสร็จ">{r.number}</td><td data-l={`ผู้${w.donate}`}>{r.who}<br /><span className="sm muted">{r.company ? "นิติบุคคล" : "บุคคล"}</span></td>
                <td data-l="ยอด (บาท)">{r.amount.toLocaleString("th-TH", { minimumFractionDigits: 2 })}</td><td data-l="วันที่รับ">{thDate(r.at)}</td><td data-l="ส่งได้ถึง">{thDate(r.deadline)}</td>
                <td data-l="สถานะ">{r.problem ? <span className="pill p-bad">{r.problem}</span> : r.late ? <span className="pill p-bad">เลยกำหนด ติดต่อสรรพากรพื้นที่</span> : <span className="pill p-wait">อยู่ในไฟล์</span>}</td>
              </tr>))}</tbody></table></div>
          {!!edOk.length && (
            <form action={eDonationDoneAction} className="stack">
              {edOk.map((r) => <input key={r.docId} type="hidden" name="n" value={r.number} />)}
              <label className="check"><input type="checkbox" name="confirm" required /> <span>อัปโหลดไฟล์นี้ในเว็บกรมสรรพากรแล้ว และหน้าเว็บขึ้นว่า &ldquo;บันทึกข้อมูลเรียบร้อยแล้ว&rdquo;</span></label>
              <div className="row"><button className="btn">บันทึกว่าส่งครบ {edOk.length} รายการแล้ว</button></div>
            </form>)}
          {edq.some((r) => r.problem) && <p className="sm muted" style={{ margin: 0 }}>รายการที่มีปัญหาไม่อยู่ในไฟล์ ให้แก้ข้อมูลกับผู้{w.donate} แล้วบันทึกในเว็บกรมฯ ด้วยมือ จากนั้นกดปุ่มในตารางด้านล่าง</p>}
        </section>)}
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>ผู้{w.donate}</th><th>ยอด (บาท)</th><th>ช่องทาง</th><th>สถานะเงิน</th><th>ใบเสร็จ</th><th>e-Donation</th></tr></thead>
        <tbody>{rows.map((p) => (
          <tr key={p.id} className="pay">
            <td data-l={`ผู้${w.donate}`}><b>{p.who}</b><br /><span className="sm muted">{p.company ? "นิติบุคคล" : "บุคคล"} · {thDate(p.at)}</span></td>
            <td data-l="ยอด (บาท)">{p.amount.toLocaleString("th-TH")}</td>
            <td data-l="ช่องทาง">{p.method === "transfer" ? "โอน + สลิป" : "PromptPay"}{p.slipKey && <> · <a className="lnk sm" href={`/api/slip/${p.id}`} target="_blank" rel="noopener">ดูสลิป</a></>}</td>
            <td data-l="สถานะเงิน">{p.confirmed ? <span className="pill p-ok">เงินเข้าแล้ว</span> : <span className="row" style={{ flexWrap: "nowrap" }}><span className="pill p-wait">รอตรวจสลิป</span>
              <form action={confirmPaymentAction}><input type="hidden" name="id" value={p.id} /><button className="btn sm pri">ยืนยันยอด</button></form></span>}</td>
            <td data-l="ใบเสร็จ">{p.doc ? <a className="lnk sm" href={`/api/receipt/${p.id}`} target="_blank" rel="noopener">{p.doc} · PDF</a> : <span className="muted">ออกหลังยืนยันยอด</span>}</td>
            <td data-l="e-Donation">{!p.wantsTax || p.kind === "sponsor" ? <span className="pill p-n">ไม่ขอลดหย่อน</span> : p.eDonation === "recorded" ? <span className="pill p-ok">ส่ง e-Donation แล้ว</span>
              : p.doc ? <form action={eDonationAction}><input type="hidden" name="id" value={p.id} /><button className="btn sm">บันทึกว่าส่ง e-Donation แล้ว</button></form> : <span className="pill p-wait">รอบันทึก</span>}</td>
          </tr>))}
          {!rows.length && <tr><td colSpan={6} className="muted">ยังไม่มีรายการ</td></tr>}</tbody></table></div></div>
      {tax}<p className="note">เลขใบเสร็จรันต่อเนื่องต่อปี ไม่มีเลขซ้ำหรือเลขข้าม ทุกการแก้ไขบันทึกใน log</p>
    </>
  );
}
