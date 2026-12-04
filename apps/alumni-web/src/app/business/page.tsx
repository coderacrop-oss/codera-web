import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { invitesFor, listBusinesses } from "@/server/business";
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
  return (
    <div className="stack">
      <div className="row between"><h1>{w.business}{w.alumni}</h1><Link className="btn pri" href="/business/mine">ธุรกิจของฉัน</Link></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {invites.map((i) => (
        <form key={i.id} action={teamAnswerAction} className="card row invite">
          <input type="hidden" name="teamId" value={i.id} />
          <span className="grow"><b>{i.from}</b> เพิ่มคุณในทีม <b>{i.biz}</b> ตำแหน่ง {i.role}</span>
          <button className="btn pri sm" name="ok" value="1">ยืนยัน</button><button className="btn sm" name="ok" value="0">ไม่ใช่ฉัน</button>
        </form>
      ))}
      <form className="search" role="search">
        <input name="q" defaultValue={sp.q} placeholder="ค้นหาชื่อร้าน บริการ หรือหมวด" aria-label="ค้นหาธุรกิจ" />
        <select name="cat" defaultValue={sp.cat || ""} aria-label="หมวด"><option value="">ทุกหมวด</option>{r.categories.map((k) => <option key={k}>{k}</option>)}</select>
        <button className="btn pri">ค้นหา</button>
      </form>
      <p className="muted sm" aria-live="polite">พบ {r.items.length} ธุรกิจ</p>
      {r.items.length ? <div className="grid bizgrid">{r.items.map((b) => <BizCardView key={b.id} b={b} cohort={w.cohort} />)}</div>
        : <p className="card muted">ยังไม่มี{w.business}ที่ตรงกับคำค้น</p>}
    </div>
  );
}
