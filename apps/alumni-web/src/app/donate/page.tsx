import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { campaigns, myPledges, thDate } from "@/server/donation";
import { pledgeAction } from "./actions";

export const metadata: Metadata = { title: "บริจาค" };
export const dynamic = "force-dynamic";
const baht = (n: number) => n.toLocaleString("th-TH") + " บาท";

export default async function Donate({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; cp?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/donate");
  if (!c.cfg.features.donation) notFound();
  const w = allTerms(c.cfg), fin = c.cfg.finance || {};
  const [cps, mine] = await withTenant(c.tid, (tx) => Promise.all([campaigns(tx, c.tid), myPledges(tx, c.tid, c.member.id)]));
  const open = cps.filter((x) => x.open);
  return (
    <div className="stack">
      <div><h1>{w.donate}</h1>{fin.taxStatus && <p className="muted sm">{fin.taxStatus}</p>}</div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {!open.length && <p className="card muted">ยังไม่มีแคมเปญที่เปิดรับ</p>}
      {open.map((cp) => (
        <section key={cp.id} className="card stack" id={`cp-${cp.id}`}>
          <div><span className="eyebrow">{cp.kind === "sponsor" ? "สปอนเซอร์" : "บริจาค"} · ปิดรับ {thDate(cp.endsAt)}</span><h2>{cp.name}</h2></div>
          {cp.detail && <p className="pre sm">{cp.detail}</p>}
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={cp.goal} aria-valuenow={cp.got} aria-label="ยอดที่ได้"><span style={{ width: `${Math.min(100, (cp.got / cp.goal) * 100)}%` }} /></div>
          <p className="sm"><b>{baht(cp.got)}</b> จากเป้า {baht(cp.goal)} · {cp.people} คน</p>
          <details open={sp.cp === cp.id}>
            <summary className="btn pri">ร่วม{cp.kind === "sponsor" ? "สนับสนุน" : "บริจาค"}</summary>
            <form action={pledgeAction} className="stack pledge" encType="multipart/form-data">
              <input type="hidden" name="campaignId" value={cp.id} />
              <div className="grid2">
                <label htmlFor={`amt-${cp.id}`}>จำนวนเงิน (บาท) *<input id={`amt-${cp.id}`} name="amount" inputMode="numeric" required placeholder="เช่น 1000" /></label>
                <label htmlFor={`nm-${cp.id}`}>ชื่อในใบเสร็จ<input id={`nm-${cp.id}`} name="name" maxLength={120} placeholder={`${c.member.firstName} ${c.member.lastName}`} /></label>
              </div>
              <label className="check"><input type="checkbox" name="company" /> ในนามนิติบุคคล</label>
              <label className="check"><input type="checkbox" name="wantsTax" /> ต้องการใช้สิทธิลดหย่อนภาษี (e-Donation)</label>
              <label htmlFor={`tax-${cp.id}`}>เลขประจำตัวผู้เสียภาษี 13 หลัก<span className="hint">ใส่เมื่อต้องการลดหย่อน ระบบเก็บแบบเข้ารหัส</span><input id={`tax-${cp.id}`} name="taxId" inputMode="numeric" maxLength={17} autoComplete="off" /></label>
              <label className="check"><input type="checkbox" name="anonymous" /> ไม่ประสงค์ออกนามในรายชื่อผู้บริจาค</label>
              <fieldset className="stack-sm"><legend>วิธีชำระ</legend>
                <label className="check"><input type="radio" name="method" value="promptpay" defaultChecked /> PromptPay{fin.promptpay ? ` ${fin.promptpay}` : ""}</label>
                <label className="check"><input type="radio" name="method" value="transfer" /> โอนเงิน{fin.bank ? ` ${fin.bank}` : ""} แล้วแนบสลิป</label>
                <label htmlFor={`slip-${cp.id}`}>สลิป<input id={`slip-${cp.id}`} name="slip" type="file" accept="image/jpeg,image/png,image/webp" /></label>
              </fieldset>
              <div className="row"><button className="btn pri">ยืนยัน</button></div>
            </form>
          </details>
        </section>
      ))}
      {mine.length > 0 && <section className="card stack"><h2>การสนับสนุนของฉัน</h2>
        <ul className="list-plain stack-sm">{mine.map((p) => (
          <li key={p.id} className="row between"><span>{p.campaign} · {baht(p.amount)} · <span className="muted sm">{thDate(p.at)}</span></span>
            {p.confirmed && p.doc ? <a className="btn sm" href={`/api/receipt/${p.id}`} target="_blank" rel="noopener">ใบเสร็จ {p.doc}</a> : <span className="pill warn">รอตรวจยอด</span>}</li>
        ))}</ul></section>}
    </div>
  );
}
