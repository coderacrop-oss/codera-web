import type { Metadata } from "next";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { CONTACT_KINDS, CONTACT_LABEL } from "@/server/rules";
import { avatarOf, EDU_ROWS, JOB_ROWS } from "@/server/members";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { Avatar } from "@/components/avatar";
import { PhotoForm, ProfileForm } from "./form";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์" };
export const dynamic = "force-dynamic";

export default async function EditProfile({ searchParams }: { searchParams: Promise<{ photo?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/profile/edit");
  const m = c.member;
  const [jobs, contacts, edus] = await withTenant(c.tid, (tx) => Promise.all([
    tx.job.findMany({ where: { tenantId: c.tid, memberId: m.id }, orderBy: { sort: "asc" }, take: JOB_ROWS }),
    tx.contact.findMany({ where: { tenantId: c.tid, memberId: m.id } }),
    tx.education.findMany({ where: { tenantId: c.tid, memberId: m.id }, orderBy: { sort: "asc" }, take: EDU_ROWS }),
  ]));
  const init: Record<string, string> = { fn: m.firstName, ln: m.lastName, nick: m.nickname || "", city: m.city || "", headline: m.headline || "", about: m.about || "" };
  jobs.forEach((j, i) => { init[`job_title_${i}`] = j.title; init[`job_company_${i}`] = j.company; if (j.current) init[`job_current_${i}`] = "on"; });
  edus.forEach((e, i) => { init[`edu_inst_${i}`] = e.institution; init[`edu_deg_${i}`] = e.degree || ""; init[`edu_end_${i}`] = e.endYear ? String(e.endYear) : ""; });
  for (const ct of contacts) init["ct_" + ct.kind] = ct.value;
  for (const f of c.cfg.fields) if (m.extra[f.key] != null) init["x_" + f.key] = String(m.extra[f.key]);
  const w = allTerms(c.cfg);
  const gen = Number(m.extra.gen) || null;
  const tabs: [string, string][] = [["#t-basic", "ข้อมูลส่วนตัว"], ["#t-edu", "การศึกษา"], ["#t-job", "การทำงาน"], ["#t-contact", "ช่องทางติดต่อ"],
    ...(c.cfg.fields.length ? [["#t-extra", "ข้อมูลเพิ่มเติม"] as [string, string]] : []), ["/settings/privacy", "ความเป็นส่วนตัว"]];
  return (
    <div className="stack">
      <div className="row between"><div><span className="eyebrow">EDIT PROFILE</span><h1>แก้ไข<em>โปรไฟล์</em></h1></div>
        <Link className="btn" href={`/m/${m.id}`}>ดูหน้าโปรไฟล์</Link></div>
      <nav className="etabs" aria-label="ส่วนของโปรไฟล์">{tabs.map(([h, t]) => h.startsWith("#") ? <a key={h} href={h}>{t}</a> : <Link key={h} href={h}>{t} ›</Link>)}</nav>
      {sp.photo && <p className="ok" role="status">อัปเดตรูปแล้ว</p>}
      <div className="pf">
        <div className="stack">
          <PhotoForm name={`${m.firstName} ${m.lastName}`} src={avatarOf(m)} hasUpload={!!m.avatarKey} />
          <ProfileForm init={init} fields={c.cfg.fields} contacts={CONTACT_KINDS.map((k) => [k, CONTACT_LABEL[k]])} jobRows={JOB_ROWS} eduRows={EDU_ROWS} />
        </div>
        <aside className="stack prev">
          <div className="card flush ph-card"><div className="cover" />
            <div className="in"><Avatar name={`${m.firstName} ${m.lastName}`} src={avatarOf(m)} size={72} />
              <div><span className="eyebrow">{gen ? `${w.cohort} ${gen}` : w.member}</span><b className="nm">{m.firstName} {m.lastName}{m.nickname ? ` (${m.nickname})` : ""}</b>
                <p className="muted sm">{[m.headline, m.city].filter(Boolean).join(" · ") || "ยังไม่ได้ใส่ตำแหน่งงาน"}</p></div></div></div>
          <p className="muted sm">ตัวอย่างการ์ดที่{w.member}คนอื่นเห็นในทำเนียบ ข้อมูลติดต่อจะเห็นตามที่ตั้งไว้ในหน้าความเป็นส่วนตัว</p>
        </aside>
      </div>
    </div>
  );
}
