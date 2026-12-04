import type { Metadata } from "next";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { CONTACT_KINDS, CONTACT_LABEL } from "@/server/rules";
import { JOB_ROWS } from "@/server/members";
import { ProfileForm } from "./form";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์" };
export const dynamic = "force-dynamic";

export default async function EditProfile() {
  const c = await requireMember("/profile/edit");
  const m = c.member;
  const [jobs, contacts] = await withTenant(c.tid, (tx) => Promise.all([
    tx.job.findMany({ where: { tenantId: c.tid, memberId: m.id }, orderBy: { sort: "asc" }, take: JOB_ROWS }),
    tx.contact.findMany({ where: { tenantId: c.tid, memberId: m.id } }),
  ]));
  const init: Record<string, string> = { fn: m.firstName, ln: m.lastName, nick: m.nickname || "", city: m.city || "", headline: m.headline || "", about: m.about || "" };
  jobs.forEach((j, i) => { init[`job_title_${i}`] = j.title; init[`job_company_${i}`] = j.company; if (j.current) init[`job_current_${i}`] = "on"; });
  for (const ct of contacts) init["ct_" + ct.kind] = ct.value;
  for (const f of c.cfg.fields) if (m.extra[f.key] != null) init["x_" + f.key] = String(m.extra[f.key]);
  return (
    <div className="stack">
      <h1>แก้ไขโปรไฟล์</h1>
      <ProfileForm init={init} fields={c.cfg.fields} contacts={CONTACT_KINDS.map((k) => [k, CONTACT_LABEL[k]])} jobRows={JOB_ROWS} />
    </div>
  );
}
