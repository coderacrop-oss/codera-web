import type { Metadata } from "next";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { newsConsent } from "@/server/members";
import { CONTACT_LABEL, TERMS_VER, VIS, VIS_LABEL } from "@/server/rules";
import { savePrivacyAction } from "./actions";
import { DeleteAccount } from "./delete";
import { avatarOf } from "@/server/members";
import { hasRooms, roomOf, unitLabel } from "@/server/shell";
import { EditShell, TabLinks, editTabs } from "@/components/edit-shell";
import { Ic } from "@/components/icons";

export const metadata: Metadata = { title: "ความเป็นส่วนตัว" };
export const dynamic = "force-dynamic";

function VisSelect({ name, value, label }: { name: string; value: string; label: string }) {
  return <label className="f" htmlFor={name}>{label}<select className="t" id={name} name={name} defaultValue={value}>{VIS.map((v) => <option key={v} value={v}>{VIS_LABEL[v]}</option>)}</select></label>;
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
    <EditShell title="แก้ไขโปรไฟล์" sub={`เลือกว่าข้อมูลแต่ละอย่างให้ใครเห็นได้ ชื่อ ${w.cohort} และรูปแสดงให้สมาชิกที่ยืนยันตัวตนแล้วเห็นเสมอ`}
      tabs={<TabLinks tabs={editTabs(hasRooms(c.cfg), c.cfg.features.businessProfile, w.cohort, w.room)} active="pv" />}
      preview={{ id: c.member.id, name: `${c.member.firstName} ${c.member.lastName}`, avatar: avatarOf(c.member), headline: c.member.headline, unit: unitLabel(c.cfg, c.gen, roomOf(c.member.extra)) }}
      aside={<div className="card stackv" id="pdpa"><h3>ข้อมูลของฉัน</h3>
        <p className="sm muted" style={{ margin: "-4px 0 4px" }}>ตามสิทธิ์ใน PDPA ดาวน์โหลดสำเนาข้อมูลทั้งหมดที่ระบบเก็บ หรือลบบัญชีได้เอง ประวัติบริจาคและใบเสร็จเก็บต่อตามกฎหมายภาษี</p>
        <p className="sm">คุณยอมรับ <a href="/terms" target="_blank">เงื่อนไขการใช้งาน</a> และ <a href="/privacy" target="_blank">นโยบายความเป็นส่วนตัว</a> ฉบับ {TERMS_VER}
          {consent ? ` เมื่อ ${consent.at.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}` : ""}</p>
        <div className="row"><a className="btn sm" href="/api/my-data" download><Ic n="down" />ดาวน์โหลดข้อมูลของฉัน</a></div>
        <DeleteAccount /></div>}>
      {sp.saved && <p className="ok" role="status" style={{ marginBottom: 14 }}>บันทึกแล้ว</p>}
      <form action={savePrivacyAction} className="stackv">
        <div className="fg">
          {contacts.map((ct) => <VisSelect key={ct.kind} name={"cv_" + ct.kind} value={ct.visibility} label={CONTACT_LABEL[ct.kind] || ct.kind} />)}
          <VisSelect name="v_about" value={v.about || "PUBLIC_MEMBERS"} label="เกี่ยวกับฉัน" />
          <VisSelect name="v_jobs" value={v.jobs || "PUBLIC_MEMBERS"} label="ประวัติการทำงาน" />
          {c.cfg.features.businessProfile && <VisSelect name="v_biz" value={v.biz || "PUBLIC_MEMBERS"} label={`ข้อมูล${w.business}`} />}
        </div>
        {!contacts.length && <p className="note">ยังไม่มีช่องทางติดต่อ เพิ่มได้ที่แท็บช่องทางติดต่อ</p>}
        <label className="row sm" style={{ flexWrap: "nowrap", color: "var(--ink)" }}><input type="checkbox" name="listed" defaultChecked={c.member.listed} /> แสดงฉันในผลค้นหาทำเนียบ</label>
        <div className="lock"><Ic n="shield" />คนที่ไม่ได้เข้าสู่ระบบจะไม่เห็นข้อมูลสมาชิกใด ๆ</div>
        <div className="sep" style={{ margin: 0 }} /><h3>รับข่าวสารจากสมาคม</h3><p className="sm muted" style={{ marginTop: -8 }}>เปลี่ยนใจได้ทุกเมื่อ อีเมลทุกฉบับมีลิงก์เลิกรับ</p>
        <label className="row sm" style={{ flexWrap: "nowrap", color: "var(--ink)" }}><input type="checkbox" name="news" defaultChecked={news.news} /> รับข่าวทางอีเมล</label>
        <label className="row sm" style={{ flexWrap: "nowrap", color: "var(--ink)" }}><input type="checkbox" name="newsLine" defaultChecked={news.newsLine} /> รับข่าวทาง LINE (เมื่อสมาคมเชื่อม LINE OA แล้ว)</label>
        <div className="row savebar"><a className="btn" href={`/m/${c.member.id}`}>ยกเลิก</a><button className="btn pri">บันทึก</button></div>
      </form>
    </EditShell>
  );
}
