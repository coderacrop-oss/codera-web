import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { cohortMembers, myCodes } from "@/server/org";
import { Avatar } from "@/components/avatar";
import { newCodeAction, setLeaderAction } from "../actions";

export const metadata: Metadata = { title: "รุ่น" };
export const dynamic = "force-dynamic";

export default async function Cohort({ params, searchParams }: { params: Promise<{ gen: string }>; searchParams: Promise<{ ok?: string; e?: string; code?: string; days?: string }> }) {
  const gen = Number((await params).gen);
  const sp = await searchParams;
  const c = await requireMember(`/org/${gen}`);
  if (!c.cfg.features.orgChart || !Number.isInteger(gen) || gen < 1) notFound();
  const w = allTerms(c.cfg);
  const admin = c.owner || c.leads.includes(gen);
  const unit = await withTenant(c.tid, (tx) => tx.orgUnit.findUnique({ where: { id: `${c.tid}-g${gen}` }, select: { id: true } }));
  if (!unit) notFound();
  const [ms, codes] = await withTenant(c.tid, (tx) => Promise.all([cohortMembers(tx, c.tid, gen, admin), admin ? myCodes(tx, c.tid, c.user.id) : Promise.resolve([])]));
  const leads = ms.filter((m) => m.lead);
  return (
    <div className="stack">
      <div><Link href="/org" className="sm">← แผนผัง{w.cohort}</Link><h1>{w.cohort} {gen}</h1><p className="muted sm">{ms.filter((m) => m.status === "ACTIVE").length} คน</p></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      <section className="card stack"><h2>{w.cohortLead}</h2>
        {leads.length ? <div className="row">{leads.map((l) => <Link key={l.id} href={`/m/${l.id}`} className="row"><Avatar name={l.name} src={l.avatar} size={40} /><b>{l.name}</b></Link>)}</div>
          : <p className="muted sm">ยังไม่มี{w.cohortLead}{c.owner ? ` กด ตั้งเป็น${w.cohortLead} ที่ชื่อสมาชิกด้านล่าง` : ""}</p>}
      </section>
      {admin && <section className="card stack" id="codes"><h2>รหัสเชิญเข้า{w.cohort}</h2>
        <p className="muted sm">ให้{w.alumni}ที่ไม่มีรหัสสมาชิกใช้สมัคร ใช้ได้ครั้งเดียว</p>
        {sp.code && <p className="ok code" role="status">รหัสใหม่ <b>{sp.code}</b> ใช้ได้ {sp.days} วัน</p>}
        <form action={newCodeAction}><input type="hidden" name="gen" value={gen} /><button className="btn pri">สร้างรหัสเชิญ</button></form>
        {codes.filter((x) => x.gen === gen).length > 0 && <ul className="list-plain sm">{codes.filter((x) => x.gen === gen).map((x) => <li key={x.code}><code>{x.code}</code> · {x.used ? "ใช้แล้ว" : x.expired ? "หมดอายุ" : "ยังไม่ใช้"}</li>)}</ul>}
      </section>}
      <ul className="list-plain stack-sm">
        {ms.map((m) => (
          <li key={m.id} className="card row person-row">
            <Link href={`/m/${m.id}`} className="row grow"><Avatar name={m.name} src={m.avatar} size={40} /><span><b>{m.name}{m.nick ? ` (${m.nick})` : ""}</b>
              {m.lead && <span className="pill good">{w.cohortLead}</span>}{m.status !== "ACTIVE" && <span className="pill warn">รออนุมัติ</span>}
              <span className="muted sm" style={{ display: "block" }}>{m.headline}</span></span></Link>
            {c.owner && m.status === "ACTIVE" && <form action={setLeaderAction}><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="gen" value={gen} />
              <button className={"btn sm" + (m.lead ? " ghost" : "")} name="on" value={m.lead ? "0" : "1"}>{m.lead ? `ถอน${w.cohortLead}` : `ตั้งเป็น${w.cohortLead}`}</button></form>}
          </li>
        ))}
      </ul>
    </div>
  );
}
