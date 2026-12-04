import type { Metadata } from "next";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { CONTACT_KINDS, CONTACT_LABEL } from "@/server/rules";
import { avatarOf, EDU_ROWS, JOB_ROWS } from "@/server/members";
import { hasRooms, roomOf, unitLabel } from "@/server/shell";
import { PreviewAside, editTabs } from "@/components/edit-shell";
import { ProfileForm } from "./form";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์" };
export const dynamic = "force-dynamic";
const month = (d: Date | null) => (d ? d.toISOString().slice(0, 7) : "");

export default async function EditProfile({ searchParams }: { searchParams: Promise<{ photo?: string; tab?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/profile/edit");
  const m = c.member, w = allTerms(c.cfg), rooms = hasRooms(c.cfg);
  const [jobs, contacts, edus, expAll, expMine, roomRows] = await withTenant(c.tid, (tx) => Promise.all([
    tx.job.findMany({ where: { tenantId: c.tid, memberId: m.id }, orderBy: { sort: "asc" }, take: JOB_ROWS }),
    tx.contact.findMany({ where: { tenantId: c.tid, memberId: m.id } }),
    tx.education.findMany({ where: { tenantId: c.tid, memberId: m.id }, orderBy: { sort: "asc" }, take: EDU_ROWS }),
    tx.expertise.findMany({ where: { tenantId: c.tid }, select: { label: true }, orderBy: { label: "asc" }, take: 30 }),
    tx.memberExpertise.findMany({ where: { tenantId: c.tid, memberId: m.id }, select: { expertise: { select: { label: true } } } }),
    rooms ? tx.member.findMany({ where: { tenantId: c.tid, deletedAt: null }, select: { extra: true } }) : Promise.resolve([]),
  ]));
  const init: Record<string, string> = { fn: m.firstName, ln: m.lastName, nick: m.nickname || "", city: m.city || "", headline: m.headline || "", about: m.about || "", room: String(roomOf(m.extra) || "") };
  jobs.forEach((j, i) => { init[`job_title_${i}`] = j.title; init[`job_company_${i}`] = j.company; init[`job_start_${i}`] = month(j.start); init[`job_end_${i}`] = month(j.end); init[`job_ind_${i}`] = j.industry || ""; });
  edus.forEach((e, i) => { init[`edu_inst_${i}`] = e.institution; init[`edu_deg_${i}`] = e.degree || ""; init[`edu_end_${i}`] = e.endYear ? String(e.endYear) : ""; });
  for (const ct of contacts) init["ct_" + ct.kind] = ct.value;
  for (const f of c.cfg.fields) if (m.extra[f.key] != null) init["x_" + f.key] = String(m.extra[f.key]);
  const maxRoom = Math.max(6, ...roomRows.map((r) => roomOf(r.extra) || 0));
  const tab = ["me", "edu", "work", "ct"].includes(sp.tab || "") ? sp.tab! : "me";
  const name = `${m.firstName} ${m.lastName}`;
  return (
    <div className="g2">
      <div className="card flush">
        <div style={{ padding: "18px 20px 0" }}><span className="eyebrow">EDIT PROFILE</span><h1>แก้ไขโปรไฟล์</h1>
          <p className="muted" style={{ margin: "4px 0 8px" }}>แก้ได้เองทุกส่วน ข้อมูล{w.cohort}ต้องผ่านผู้ดูแล</p>
          {sp.photo && <p className="ok" role="status" style={{ marginBottom: 8 }}>อัปเดตรูปแล้ว</p>}</div>
        <ProfileForm init={init} fields={c.cfg.fields} contacts={CONTACT_KINDS.map((k) => [k, CONTACT_LABEL[k]])} jobRows={JOB_ROWS} eduRows={EDU_ROWS}
          tabs={editTabs(rooms, c.cfg.features.businessProfile, w.cohort, w.room)} tab={tab} memberId={m.id}
          photo={{ name, src: avatarOf(m), hasUpload: !!m.avatarKey }} gen={c.gen ? String(c.gen) : ""} rooms={rooms ? Array.from({ length: maxRoom }, (_, i) => i + 1) : null}
          cohort={w.cohort} room={w.room} expAll={expAll.map((e) => e.label)} expMine={expMine.map((e) => e.expertise.label)} />
        <datalist id="inds">{["เทคโนโลยี", "การเงิน", "การแพทย์", "การศึกษา", "อาหารและเครื่องดื่ม", "อสังหาริมทรัพย์", "ค้าปลีก", "กฎหมาย", "การผลิต", "ภาครัฐ"].map((x) => <option key={x} value={x} />)}</datalist>
      </div>
      <PreviewAside preview={{ id: m.id, name, avatar: avatarOf(m), headline: m.headline, unit: unitLabel(c.cfg, c.gen, roomOf(m.extra)) }} />
    </div>
  );
}

