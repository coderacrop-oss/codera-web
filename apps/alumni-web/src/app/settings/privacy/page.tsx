import type { Metadata } from "next";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { newsConsent } from "@/server/members";
import { CONTACT_LABEL, TERMS_VER, VIS, VIS_LABEL } from "@/server/rules";
import { savePrivacyAction } from "./actions";
import { DeleteAccount } from "./delete";

export const metadata: Metadata = { title: "ความเป็นส่วนตัว" };
export const dynamic = "force-dynamic";

function VisSelect({ name, value, label }: { name: string; value: string; label: string }) {
  return <label htmlFor={name}>{label}<select id={name} name={name} defaultValue={value}>{VIS.map((v) => <option key={v} value={v}>{VIS_LABEL[v]}</option>)}</select></label>;
}

export default async function Privacy({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const c = await requireMember("/settings/privacy");
  const sp = await searchParams;
  const w = allTerms(c.cfg);
  const [contacts, news, consent] = await withTenant(c.tid, (tx) => Promise.all([
    tx.contact.findMany({ where: { tenantId: c.tid, memberId: c.member.id }, select: { kind: true, visibility: true } }),
    newsConsent(tx, c.tid, c.user.id),
    tx.consentRecord.findFirst({ where: { tenantId: c.tid, userId: c.user.id, kind: "terms", version: TERMS_VER }, orderBy: { at: "desc" }, select: { at: true } }),
  ]));
  const v = c.member.visibility;
  return (
    <div className="stack">
      <h1>ความเป็นส่วนตัว</h1>
      {sp.saved && <p className="ok" role="status">บันทึกแล้ว</p>}
      <form action={savePrivacyAction} className="stack">
        <section className="card stack"><h2>ใครเห็นข้อมูลของคุณ</h2>
          <p className="muted sm">ชื่อ {w.cohort} และรูปเห็นได้ทุกคนที่เป็นสมาชิก ส่วนอื่นเลือกได้</p>
          <label className="check"><input type="checkbox" name="listed" defaultChecked={c.member.listed} /> แสดงฉันในผลค้นหาทำเนียบ</label>
          <div className="grid2">
            <VisSelect name="v_about" value={v.about || "PUBLIC_MEMBERS"} label="เกี่ยวกับฉัน" />
            <VisSelect name="v_jobs" value={v.jobs || "PUBLIC_MEMBERS"} label="การทำงาน" />
            {c.cfg.features.businessProfile && <VisSelect name="v_biz" value={v.biz || "PUBLIC_MEMBERS"} label={w.business} />}
            {contacts.map((ct) => <VisSelect key={ct.kind} name={"cv_" + ct.kind} value={ct.visibility} label={CONTACT_LABEL[ct.kind] || ct.kind} />)}
          </div>
          {!contacts.length && <p className="muted sm">ยังไม่มีช่องทางติดต่อ เพิ่มได้ที่หน้าแก้ไขโปรไฟล์</p>}
        </section>
        <section className="card stack"><h2>การรับข่าวสาร</h2>
          <label className="check"><input type="checkbox" name="news" defaultChecked={news.news} /> รับข่าวทางอีเมล</label>
          <label className="check"><input type="checkbox" name="newsLine" defaultChecked={news.newsLine} /> รับข่าวทาง LINE</label>
          <p className="muted sm">ถอนความยินยอมได้ทุกเมื่อ ระบบบันทึกเวลาที่คุณเปลี่ยนไว้เป็นหลักฐาน</p>
        </section>
        <div className="row"><button className="btn pri">บันทึก</button></div>
      </form>
      <section className="card stack" id="pdpa"><h2>ข้อมูลของคุณตาม PDPA</h2>
        <p className="sm">คุณยอมรับ <a href="/terms" target="_blank">เงื่อนไขการใช้งาน</a> และ <a href="/privacy" target="_blank">นโยบายความเป็นส่วนตัว</a> ฉบับ {TERMS_VER}
          {consent ? ` เมื่อ ${consent.at.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}` : ""}</p>
        <div className="row"><a className="btn" href="/api/my-data" download>ดาวน์โหลดข้อมูลของฉัน (JSON)</a></div>
        <DeleteAccount />
      </section>
    </div>
  );
}
