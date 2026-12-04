import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { visibleFields } from "@/config/fields";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { loadProfile, searchMembers } from "@/server/members";
import { businessesOf } from "@/server/business";
import { BizCardView } from "@/components/biz-card";
import { CONTACT_LABEL } from "@/server/rules";
import { Avatar } from "@/components/avatar";

export const metadata: Metadata = { title: "โปรไฟล์" };
export const dynamic = "force-dynamic";

const href = (k: string, v: string) =>
  k === "phone" ? `tel:${v.replace(/[^0-9+]/g, "")}` : k === "email" ? `mailto:${v}` : k === "line" ? `https://line.me/ti/p/~${encodeURIComponent(v.replace(/^@?/, ""))}`
  : /^https:\/\//i.test(v) ? v : null;

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await requireMember(`/m/${id}`);
  const w = allTerms(c.cfg);
  const viewer = { roles: c.roles, gen: c.gen, memberId: c.member.id };
  const [p, biz, mates] = await withTenant(c.tid, async (tx) => {
    const prof = await loadProfile(tx, c.tid, id, viewer);
    return [prof, prof && c.cfg.features.businessProfile ? await businessesOf(tx, c.tid, id, viewer) : null,
      prof?.gen ? (await searchMembers(tx, c.tid, "", prof.gen, 0)).items.filter((m) => m.id !== id).slice(0, 6) : []] as const;
  });
  if (!p) notFound();
  const fields = visibleFields(c.cfg, { self: p.self, sameCohort: !!c.gen && c.gen === p.gen, signedIn: true }).filter((f) => p.extra[f.key] != null && p.extra[f.key] !== "");
  return (
    <article className="stack">
      <div className="card flush ph-card">
        <div className="cover xl" />
        <div className="in">
          <Avatar name={p.name} src={p.avatar} size={132} />
          <div className="grow"><span className="eyebrow">{p.gen ? `${w.cohort} ${p.gen}` : w.member}</span>
            <h1>{p.name}{p.nick ? <span className="muted"> ({p.nick})</span> : null}</h1>
            <p className="muted">{[p.headline, p.city].filter(Boolean).join(" · ")}</p></div>
          {p.self && <Link className="btn" href="/profile/edit">แก้ไขโปรไฟล์</Link>}
        </div>
      </div>
      <div className="pf">
        <div className="stack">
          {p.about && <section className="card"><h2>เกี่ยวกับ</h2><p className="pre">{p.about}</p></section>}
          {p.jobs.length > 0 && <section className="card"><h2>การทำงาน</h2><ul className="tl list-plain">{p.jobs.map((j, i) => <li key={i}><span className="lg" aria-hidden="true">{j.company.slice(0, 1)}</span><div><b>{j.title}</b><span className="muted sm">{j.company}</span>{j.current ? <span className="pill good">ปัจจุบัน</span> : null}</div></li>)}</ul></section>}
          {p.education.length > 0 && <section className="card"><h2>การศึกษา</h2><ul className="tl list-plain">{p.education.map((e, i) => <li key={i}><span className="lg" aria-hidden="true">{e.institution.slice(0, 1)}</span><div><b>{e.institution}</b><span className="muted sm">{[e.degree, e.endYear].filter(Boolean).join(" · ")}</span></div></li>)}</ul></section>}
          {biz && (biz.own.length > 0 || biz.team.length > 0) && <section className="stack"><h2>{w.business}</h2>
            <div className="grid bizgrid">{biz.own.map((b) => <BizCardView key={b.id} b={b} cohort={w.cohort} />)}
              {biz.team.map((t) => <BizCardView key={t.biz.id} b={{ ...t.biz, ownerRole: `${p.name} เป็น${t.role}` }} cohort={w.cohort} />)}</div></section>}
          {fields.length > 0 && <section className="card"><h2>ข้อมูลเพิ่มเติม</h2><dl className="kv">{fields.map((f) => <div key={f.key}><dt>{f.label}</dt><dd>{String(p.extra[f.key])}</dd></div>)}</dl></section>}
          {!p.about && !p.jobs.length && !p.education.length && !fields.length && <p className="card empty">{p.self ? "ยังไม่ได้กรอกประวัติ กดแก้ไขโปรไฟล์เพื่อเพิ่ม" : "ยังไม่มีข้อมูลประวัติ"}</p>}
        </div>
        <aside className="stack">
          <section className="card"><h2>ช่องทางติดต่อ</h2>
            {p.contacts.length ? <ul className="cl list-plain">{p.contacts.map((ct) => { const u = href(ct.kind, ct.value); return <li key={ct.kind}><span className="muted sm">{CONTACT_LABEL[ct.kind] || ct.kind}</span>{u ? <a href={u} rel="noopener noreferrer" target={u.startsWith("https") ? "_blank" : undefined}>{ct.value}</a> : <span>{ct.value}</span>}</li>; })}</ul>
              : <p className="muted sm">ไม่มีช่องทางติดต่อที่คุณเห็นได้</p>}
            {p.hidden > 0 && !p.self && <p className="muted sm">ข้อมูลบางส่วนเจ้าของตั้งให้เห็นเฉพาะบางกลุ่ม</p>}
            {p.self && <Link className="btn sm wfull" href="/settings/privacy">ตั้งค่าความเป็นส่วนตัว</Link>}
          </section>
          {mates.length > 0 && <section className="card"><h2>เพื่อน{w.cohort} {p.gen}</h2>
            <ul className="mates list-plain">{mates.map((m) => <li key={m.id}><Link href={`/m/${m.id}`}><Avatar name={m.name} src={m.avatar} size={40} /><span><b>{m.name}</b><span className="muted sm">{m.headline || ""}</span></span></Link></li>)}</ul>
            <Link className="sm" href={`/directory?gen=${p.gen}`}>ดูทั้งหมด</Link></section>}
        </aside>
      </div>
    </article>
  );
}
