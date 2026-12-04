import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { campaigns, pledgesForOwner, thDate } from "@/server/donation";
import { closeCampaignAction, confirmPaymentAction, createCampaignAction, eDonationAction } from "./actions";

export const metadata: Metadata = { title: "บริจาคและใบเสร็จ" };
export const dynamic = "force-dynamic";
const baht = (n: number) => n.toLocaleString("th-TH") + " บาท";

export default async function Donations({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/donations");
  if (!c.owner || !c.cfg.features.donation) redirect("/admin");
  const w = allTerms(c.cfg);
  const [cps, ps] = await withTenant(c.tid, (tx) => Promise.all([campaigns(tx, c.tid), pledgesForOwner(tx, c.tid)]));
  const waiting = ps.filter((p) => !p.confirmed);
  return (
    <div className="stack">
      <div><Link href="/admin" className="sm">← ผู้ดูแล</Link><h1>{w.donate}และใบเสร็จ</h1>
        {!c.cfg.finance?.legalName && <p className="err sm">ยังไม่ได้ตั้งชื่อนิติบุคคลและที่อยู่สำหรับใบเสร็จ (finance ในไฟล์ตั้งค่าสมาคม) ใบเสร็จจะใช้ชื่อสมาคมแทน</p>}</div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <section className="stack"><h2>รอตรวจยอด ({waiting.length})</h2>
        {!waiting.length ? <p className="card muted">ไม่มีรายการค้าง</p> : <ul className="list-plain stack-sm">{waiting.map((p) => (
          <li key={p.id} className="card row between pay">
            <span><b>{p.who}</b>{p.company ? " (นิติบุคคล)" : ""} · {baht(p.amount)}<span className="muted sm" style={{ display: "block" }}>{p.campaign} · {p.method === "transfer" ? "โอน + สลิป" : "PromptPay"} · {thDate(p.at)}{p.wantsTax ? " · ขอลดหย่อน" : ""}</span></span>
            <span className="row">{p.slipKey && <a className="btn sm" href={`/api/slip/${p.id}`} target="_blank" rel="noopener">ดูสลิป</a>}
              <form action={confirmPaymentAction}><input type="hidden" name="id" value={p.id} /><button className="btn pri sm">ยืนยันยอดและออกใบเสร็จ</button></form></span>
          </li>))}</ul>}
      </section>
      <section className="stack"><h2>ออกใบเสร็จแล้ว</h2>
        <ul className="list-plain stack-sm">{ps.filter((p) => p.confirmed).map((p) => (
          <li key={p.id} className="card row between pay">
            <span><b>{p.doc}</b> · {p.who} · {baht(p.amount)}<span className="muted sm" style={{ display: "block" }}>{p.campaign}</span></span>
            <span className="row"><a className="btn sm" href={`/api/receipt/${p.id}`} target="_blank" rel="noopener">PDF</a>
              {p.wantsTax && p.kind !== "sponsor" && (p.eDonation === "recorded" ? <span className="pill good">ส่ง e-Donation แล้ว</span>
                : <form action={eDonationAction}><input type="hidden" name="id" value={p.id} /><button className="btn sm">บันทึกว่าส่ง e-Donation แล้ว</button></form>)}</span>
          </li>))}</ul>
      </section>
      <section className="stack"><h2>แคมเปญ</h2>
        <ul className="list-plain stack-sm">{cps.map((cp) => (
          <li key={cp.id} className="card row between"><span><b>{cp.name}</b> · {baht(cp.got)} / {baht(cp.goal)} · {cp.people} คน <span className={"pill " + (cp.open ? "good" : "")}>{cp.open ? "เปิดรับ" : "ปิดแล้ว"}</span></span>
            {cp.open && <form action={closeCampaignAction}><input type="hidden" name="id" value={cp.id} /><button className="btn ghost sm">ปิดรับ</button></form>}</li>))}</ul>
        <form action={createCampaignAction} className="card stack"><h3>สร้างแคมเปญใหม่</h3>
          <div className="grid2">
            <label htmlFor="cp-name">ชื่อแคมเปญ *<input id="cp-name" name="name" maxLength={120} required /></label>
            <label htmlFor="cp-kind">ประเภท<select id="cp-kind" name="kind"><option value="donation">บริจาค (ออกใบเสร็จบริจาค)</option><option value="sponsor">สปอนเซอร์</option></select></label>
            <label htmlFor="cp-goal">เป้าหมาย (บาท) *<input id="cp-goal" name="goal" inputMode="numeric" required /></label>
            <label htmlFor="cp-end">ปิดรับวันที่ *<input id="cp-end" name="end" type="date" required /></label>
          </div>
          <label htmlFor="cp-detail">รายละเอียด<textarea id="cp-detail" name="detail" rows={3} maxLength={2000} /></label>
          <div className="row"><button className="btn pri">สร้างแคมเปญ</button></div>
        </form>
      </section>
    </div>
  );
}
