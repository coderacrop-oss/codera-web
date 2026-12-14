import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { visibleFields } from "@/config/fields";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { loadProfile, searchMembers } from "@/server/members";
import { businessesOf } from "@/server/business";
import { VIS_LABEL } from "@/server/rules";
import { unitLabel } from "@/server/shell";
import { Avatar } from "@/components/avatar";
import { Ic } from "@/components/icons";
import { ContactButton } from "@/components/dir-ui";

export const metadata: Metadata = { title: "โปรไฟล์" };
export const dynamic = "force-dynamic";

const href = (k: string, v: string) =>
  k === "phone" ? `tel:${v.replace(/[^0-9+]/g, "")}` : k === "email" ? `mailto:${v}` : k === "line" ? `https://line.me/ti/p/~${encodeURIComponent(v.replace(/^@?/, ""))}`
  : /^https:\/\//i.test(v) ? v : null;
const ICON: Record<string, [string, string]> = { line: ["chat", "LINE"], email: ["mail", "อีเมล"], phone: ["phone", "เบอร์โทร"], linkedin: ["globe", "LinkedIn"], facebook: ["globe", "Facebook"], website: ["globe", "เว็บไซต์"] };
const MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const ym = (d: Date | null) => (d ? `${MON[d.getMonth()]} ${d.getFullYear() + 543}` : "");
const ini = (s: string) => s.replace(/^(บริษัท|มหาวิทยาลัย|โรงเรียน|ธนาคาร)\s*/, "").slice(0, 2);

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await requireMember(`/m/${id}`);
  const w = allTerms(c.cfg);
  const viewer = { roles: c.roles, gen: c.gen, memberId: c.member.id };
  const [p, biz, mates] = await withTenant(c.tid, async (tx) => {
    const prof = await loadProfile(tx, c.tid, id, viewer);
    if (!prof) return [null, null, []] as const;
    const peers = prof.gen ? (await searchMembers(tx, c.tid, { q: "", gen: prof.gen }, 0, undefined, 40)).items.filter((m) => m.id !== id) : [];
    peers.sort((a, b) => Number(b.room === prof.room) - Number(a.room === prof.room));
    return [prof, c.cfg.features.businessProfile ? await businessesOf(tx, c.tid, id, viewer) : null, peers.slice(0, 5)] as const;
  });
  if (!p) notFound();
  const fields = visibleFields(c.cfg, { self: p.self, sameCohort: !!c.gen && c.gen === p.gen, signedIn: true }).filter((f) => p.extra[f.key] != null && p.extra[f.key] !== "");
  const unit = unitLabel(c.cfg, p.gen, p.room);
  const bizList = biz ? [...biz.own.map((b) => ({ b, role: b.ownerRole })), ...biz.team.map((t) => ({ b: t.biz, role: t.role }))] : [];
  const contactRow = (k: string) => {
    const ct = p.contacts.find((x) => x.kind === k), [icon, label] = ICON[k] || ["globe", k];
    if (!ct) return ["line", "email", "phone"].includes(k) && !p.self ? <div key={k} className="lock"><Ic n="lock" />{label} ซ่อนตามการตั้งค่าของเจ้าของ</div> : null;
    const u = href(k, ct.value);
    return <div key={k} className="r"><Ic n={icon} /><div><p className="sm muted">{label}</p><p className="b">{u ? <a href={u} rel="noopener noreferrer" target={u.startsWith("https") ? "_blank" : undefined} style={{ textDecoration: "none" }}>{ct.value}</a> : ct.value}</p></div>
      {p.self ? <span className="vis"><Ic n={ct.vis === "HIDDEN" ? "lock" : "globe"} />{VIS_LABEL[ct.vis]}</span> : <span />}</div>;
  };
  return (
    <div className="g2">
      <section className="stackv">
        <div className="card flush ph-card"><div className={`cover xl k${(p.id.charCodeAt(0) % 3) + 1}`} /><div className="in"><Avatar name={p.name} src={p.avatar} size={148} />
          <div className="row between" style={{ alignItems: "flex-start", marginTop: 10 }}>
            <div><h1>{p.name}{p.nick ? <span className="muted" style={{ fontWeight: 400 }}> ({p.nick})</span> : null}</h1>
              {p.headline && <p style={{ fontSize: 17, marginTop: 4 }}>{p.headline}</p>}
              <p className="sm muted row" style={{ gap: 6, marginTop: 6 }}>{p.city && <><Ic n="pin" size={16} />{p.city}{unit ? " · " : ""}</>}{unit && <span className="pill p-ok">{unit}</span>}</p></div>
            <div className="row acts">{p.self ? <>
              <Link className="btn pri" href="/profile/edit"><Ic n="edit" size={16} />แก้ไขโปรไฟล์</Link><Link className="btn" href="/settings/privacy">ความเป็นส่วนตัว</Link><Link className="btn ghost" href="/start" title="สลับ community" aria-label="สลับ community"><Ic n="users" /><span className="m-only">สลับ community</span></Link>
              {(c.owner || c.leads.length > 0) && <Link className="btn ink m-only" href="/admin"><Ic n="shield" />หลังบ้านผู้ดูแล</Link>}
              <form action="/logout" method="post"><button className="btn ghost" title="ออกจากระบบ" aria-label="ออกจากระบบ"><Ic n="out" /><span className="m-only">ออกจากระบบ</span></button></form>
            </> : <>
              {p.contacts.length > 0 ? <ContactButton name={p.name} contacts={p.contacts} /> : null}
              {p.gen && <Link className="btn" href={`/directory?gen=${p.gen}`}>ดูเพื่อน{w.cohort}นี้</Link>}
            </>}</div>
          </div></div></div>
        {p.about && <div className="card sec"><h2>เกี่ยวกับ</h2><p className="muted pre">{p.about}</p></div>}
        {p.jobs.length > 0 && <div className="card sec"><h2>ประสบการณ์ทำงาน</h2><div className="tl">{p.jobs.map((j, i) => (
          <div key={i} className="it"><span className="lg">{ini(j.company)}</span><div><p className="b">{j.title}</p><p className="sm">{j.company}</p>
            <p className="sm muted">{[j.start ? `${ym(j.start)} – ${j.current || !j.end ? "ปัจจุบัน" : ym(j.end)}` : j.current ? "ปัจจุบัน" : "", j.industry].filter(Boolean).join(" · ")}</p></div></div>))}</div></div>}
        {(p.education.length > 0 || p.gen) && <div className="card sec"><h2>การศึกษา</h2><div className="tl">
          {p.gen && <div className="it"><span className="lg" style={{ background: "var(--leaf)", color: "#141414" }}>{c.cfg.brand.short.slice(0, 1)}</span><div><p className="b">{c.cfg.name.th.replace(/^สมาคมศิษย์เก่า|^สมาคมนิสิตเก่า|^สมาคม/, "") || c.cfg.name.th}</p><p className="sm">{unit}</p></div></div>}
          {p.education.map((e, i) => <div key={i} className="it"><span className="lg">{ini(e.institution)}</span><div><p className="b">{e.institution}</p>
            <p className="sm">{[e.degree, e.field].filter(Boolean).join(" ")}</p>{(e.startYear || e.endYear) && <p className="sm muted">{e.startYear && e.endYear ? `${e.startYear} – ${e.endYear}` : `จบปี ${e.endYear ?? e.startYear}`}</p>}</div></div>)}</div></div>}
        {bizList.map(({ b, role }) => <div key={b.id} className="card sec"><div className="row between"><h2>{w.business}</h2><span className="pill p-n">{b.category}</span></div>
          <p className="b" style={{ fontSize: 17 }}>{b.name}</p>{role && <p className="sm muted">{p.name.split(" ")[0]} เป็น{role}</p>}{b.detail && <p className="muted pre">{b.detail}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {b.imgs.length > 0 && <div className="imgs">{b.imgs.map((src, k) => <img key={k} src={src} alt={`ภาพ${w.business} ${k + 1}`} loading="lazy" />)}</div>}</div>)}
        {p.exp.length > 0 && <div className="card sec"><h2>ความเชี่ยวชาญ</h2><div className="row">{p.exp.map((e) => <Link key={e} className="chip" href={`/directory?exp=${encodeURIComponent(e)}`}>{e}</Link>)}</div></div>}
        {fields.length > 0 && <div className="card sec"><h2>ข้อมูลเพิ่มเติม</h2><dl className="kv">{fields.map((f) => <div key={f.key}><dt>{f.label}</dt><dd>{String(p.extra[f.key])}</dd></div>)}</dl></div>}
        {p.self && !p.about && !p.jobs.length && !p.education.length && !bizList.length && <div className="card empty"><h3>ยังไม่ได้กรอกประวัติ</h3><p className="sm" style={{ marginTop: 6 }}>กดแก้ไขโปรไฟล์เพื่อเพิ่มการทำงาน การศึกษา และธุรกิจ</p></div>}
      </section>
      <aside className="stackv sticky">
        <div className="card sec"><h2>ช่องทางติดต่อ</h2><div className="ct">
          {["line", "email", "phone"].map(contactRow)}{p.contacts.filter((x) => !["line", "email", "phone"].includes(x.kind)).map((x) => contactRow(x.kind))}
          {p.self && !p.contacts.length && <p className="sm muted">ยังไม่ได้ใส่ช่องทางติดต่อ</p>}</div></div>
        {mates.length > 0 && <div className="card"><h3>เพื่อน{w.cohort} {p.gen}</h3><div className="ct" style={{ marginTop: 12 }}>
          {mates.map((m) => <Link key={m.id} href={`/m/${m.id}`} className="row" style={{ textDecoration: "none", flexWrap: "nowrap" }}><Avatar name={m.name} src={m.avatar} size={40} />
            <span><span className="b sm">{m.name}</span><br /><span className="sm muted">{m.headline || unitLabel(c.cfg, m.gen, m.room)}</span></span></Link>)}</div></div>}
      </aside>
    </div>
  );
}
