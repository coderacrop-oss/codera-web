import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { visibleFields } from "@/config/fields";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { loadProfile } from "@/server/members";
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
  const [p, biz] = await withTenant(c.tid, async (tx) => {
    const prof = await loadProfile(tx, c.tid, id, viewer);
    return [prof, prof && c.cfg.features.businessProfile ? await businessesOf(tx, c.tid, id, viewer) : null] as const;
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
      {p.about && <section className="card"><h2>เกี่ยวกับ</h2><p className="pre">{p.about}</p></section>}
      {p.jobs.length > 0 && <section className="card"><h2>การทำงาน</h2><ul className="list">{p.jobs.map((j, i) => <li key={i}><b>{j.title}</b> · {j.company}{j.current ? <span className="pill">ปัจจุบัน</span> : null}</li>)}</ul></section>}
      {p.education.length > 0 && <section className="card"><h2>การศึกษา</h2><ul className="list">{p.education.map((e, i) => <li key={i}><b>{e.institution}</b>{e.degree ? ` · ${e.degree}` : ""}{e.endYear ? ` · ${e.endYear}` : ""}</li>)}</ul></section>}
      {biz && (biz.own.length > 0 || biz.team.length > 0) && <section className="stack"><h2>{w.business}</h2>
        <div className="grid bizgrid">{biz.own.map((b) => <BizCardView key={b.id} b={b} cohort={w.cohort} />)}
          {biz.team.map((t) => <BizCardView key={t.biz.id} b={{ ...t.biz, ownerRole: `${p.name} เป็น${t.role}` }} cohort={w.cohort} />)}</div></section>}
      {fields.length > 0 && <section className="card"><h2>ข้อมูลเพิ่มเติม</h2><dl className="kv">{fields.map((f) => <div key={f.key}><dt>{f.label}</dt><dd>{String(p.extra[f.key])}</dd></div>)}</dl></section>}
      <section className="card"><h2>ช่องทางติดต่อ</h2>
        {p.contacts.length ? <dl className="kv">{p.contacts.map((ct) => { const u = href(ct.kind, ct.value); return <div key={ct.kind}><dt>{CONTACT_LABEL[ct.kind] || ct.kind}</dt><dd>{u ? <a href={u} rel="noopener noreferrer" target={u.startsWith("https") ? "_blank" : undefined}>{ct.value}</a> : ct.value}</dd></div>; })}</dl>
          : <p className="muted sm">ไม่มีช่องทางติดต่อที่คุณเห็นได้</p>}
        {p.hidden > 0 && !p.self && <p className="muted sm">ข้อมูลบางส่วนเจ้าของตั้งให้เห็นเฉพาะบางกลุ่ม</p>}
      </section>
    </article>
  );
}
