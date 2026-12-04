import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { invitesFor, listBusinesses } from "@/server/business";
import { unitLabel } from "@/server/shell";
import { BizCardView } from "@/components/biz-card";
import { teamAnswerAction } from "./actions";

export const metadata: Metadata = { title: "ธุรกิจศิษย์เก่า" };
export const dynamic = "force-dynamic";

export default async function Businesses({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; ok?: string; e?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/business");
  if (!c.cfg.features.businessProfile) notFound();
  const w = allTerms(c.cfg);
  const viewer = { roles: c.roles, gen: c.gen, memberId: c.member.id };
  const [r, invites] = await withTenant(c.tid, (tx) => Promise.all([listBusinesses(tx, c.tid, viewer, sp.q || "", sp.cat || ""), invitesFor(tx, c.tid, c.member.id)]));
  const href = (cat: string) => "/business" + (cat || sp.q ? "?" + new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(cat ? { cat } : {}) }) : "");
  return (
    <div className="stackv">
      <div className="row between"><div><span className="eyebrow pink">ALUMNI BUSINESS</span><h1>{w.business}ของ<em>{w.alumni}</em></h1>
        <p className="muted" style={{ marginTop: 4 }} aria-live="polite">พบ {r.items.length} ธุรกิจ · ค้นตามประเภทแล้วติดต่อเจ้าของได้ตรง</p></div>
        <Link className="btn pri" href="/business/mine">+ เพิ่ม{w.business}ของฉัน</Link></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {invites.map((i) => (
        <form key={i.id} action={teamAnswerAction} className="card row invite">
          <input type="hidden" name="teamId" value={i.id} />
          <span className="grow"><b>{i.from}</b> เพิ่มคุณในทีม <b>{i.biz}</b> ตำแหน่ง {i.role}</span>
          <button className="btn pri sm" name="ok" value="1">ยืนยัน</button><button className="btn sm" name="ok" value="0">ไม่ใช่ฉัน</button>
        </form>
      ))}
      <div className="row chips">
        <Link className="chip" aria-pressed={!sp.cat} href={href("")}>ทั้งหมด</Link>
        {r.categories.map((k) => <Link key={k} className="chip" aria-pressed={sp.cat === k} href={href(k)}>{k}</Link>)}
        {sp.q && <Link className="chip" href={href(sp.cat || "").replace(/q=[^&]*&?/, "")}>คำค้น “{sp.q}” ✕</Link>}
      </div>
      {r.items.length ? <div className="pgrid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))" }}>{r.items.map((b) => <BizCardView key={b.id} b={b} unit={unitLabel(c.cfg, b.owner.gen, b.owner.room)} />)}</div>
        : <div className="card empty"><h3>ยังไม่มี{w.business}ที่ตรงกับคำค้น</h3></div>}
    </div>
  );
}
