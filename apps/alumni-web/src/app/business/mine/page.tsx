import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { MAX_BIZ, MAX_IMG, myBusinesses } from "@/server/business";
import { searchMembers } from "@/server/members";
import { VIS, VIS_LABEL } from "@/server/rules";
import { businessImageAction, deleteBusinessAction, saveBusinessAction, teamAddAction, teamRemoveAction } from "../actions";

export const metadata: Metadata = { title: "ธุรกิจของฉัน" };
export const dynamic = "force-dynamic";

type B = Partial<Awaited<ReturnType<typeof myBusinesses>>[number]>;
function BizForm({ b }: { b: B }) {
  const p = b.id ? `b${b.id}-` : "new-";
  return (
    <form action={saveBusinessAction} className="stack">
      {b.id && <input type="hidden" name="id" value={b.id} />}
      <div className="grid2">
        <label htmlFor={p + "name"}>ชื่อธุรกิจ *<input id={p + "name"} name="name" defaultValue={b.name} maxLength={80} required /></label>
        <label htmlFor={p + "cat"}>หมวด *<input id={p + "cat"} name="category" defaultValue={b.category} maxLength={40} required placeholder="เช่น ร้านอาหาร ไอที บัญชี" /></label>
        <label htmlFor={p + "role"}>ตำแหน่งของคุณ<input id={p + "role"} name="ownerRole" defaultValue={b.ownerRole} maxLength={60} placeholder="เจ้าของ" /></label>
        <label htmlFor={p + "vis"}>ใครเห็น<select id={p + "vis"} name="visibility" defaultValue={b.visibility || "PUBLIC_MEMBERS"}>{VIS.map((v) => <option key={v} value={v}>{VIS_LABEL[v]}</option>)}</select></label>
        <label htmlFor={p + "phone"}>เบอร์โทร<input id={p + "phone"} name="phone" defaultValue={b.phone} maxLength={30} type="tel" /></label>
        <label htmlFor={p + "line"}>LINE OA<input id={p + "line"} name="lineOa" defaultValue={b.lineOa} maxLength={60} placeholder="@ร้านของฉัน" /></label>
      </div>
      <label htmlFor={p + "web"}>เว็บไซต์<input id={p + "web"} name="website" defaultValue={b.website} maxLength={200} placeholder="https://" /></label>
      <label htmlFor={p + "detail"}>รายละเอียด<textarea id={p + "detail"} name="detail" rows={3} maxLength={600} defaultValue={b.detail} /></label>
      <div className="row"><button className="btn pri">{b.id ? "บันทึก" : "เพิ่มธุรกิจ"}</button></div>
    </form>
  );
}

export default async function MyBusinesses({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; team?: string; q?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/business/mine");
  if (!c.cfg.features.businessProfile) notFound();
  const w = allTerms(c.cfg);
  const viewer = { roles: c.roles, gen: c.gen, memberId: c.member.id };
  const [list, found] = await withTenant(c.tid, (tx) => Promise.all([
    myBusinesses(tx, c.tid, viewer),
    sp.team && sp.q ? searchMembers(tx, c.tid, sp.q, null) : Promise.resolve(null),
  ]));
  return (
    <div className="stack">
      <div><Link href="/business" className="sm">← {w.business}{w.alumni}ทั้งหมด</Link><h1>ธุรกิจของฉัน</h1>
        <p className="muted sm">เพิ่มได้ {MAX_BIZ} ธุรกิจ ธุรกิจละ {MAX_IMG} รูป ทีมที่คุณเพิ่มต้องกดยืนยันก่อนจึงจะแสดง</p></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {list.map((b) => (
        <section key={b.id} className="card stack" id={`biz-${b.id}`}>
          <div className="row between"><h2>{b.name}</h2>
            <form action={deleteBusinessAction}><input type="hidden" name="id" value={b.id} /><button className="btn danger sm">ลบธุรกิจ</button></form></div>
          <BizForm b={b} />
          <h3>รูป</h3>
          <div className="slots">{b.slots!.map((src, i) => (
            <form key={i} action={businessImageAction} className="slot" encType="multipart/form-data">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {src ? <img src={src} alt={`รูปที่ ${i + 1}`} /> : <span className="muted sm">รูปที่ {i + 1}</span>}
              <input type="hidden" name="id" value={b.id} /><input type="hidden" name="slot" value={i} />
              <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label={`เลือกรูปที่ ${i + 1}`} />
              <button className="btn sm">อัปโหลด</button>
            </form>
          ))}</div>
          <h3>ทีม</h3>
          {b.team!.length ? <ul className="list-plain stack-sm">{b.team!.map((t) => (
            <li key={t.id} className="row"><span className="grow">{t.name} · {t.role} {t.ok ? <span className="pill good">ยืนยันแล้ว</span> : <span className="pill warn">รอยืนยัน</span>}</span>
              <form action={teamRemoveAction}><input type="hidden" name="teamId" value={t.id} /><button className="btn ghost sm">นำออก</button></form></li>
          ))}</ul> : <p className="muted sm">ยังไม่มีทีม</p>}
          <form className="row" action={`/business/mine#biz-${b.id}`}>
            <input type="hidden" name="team" value={b.id} />
            <input name="q" defaultValue={sp.team === b.id ? sp.q : ""} placeholder="ค้นหาชื่อสมาชิกเพื่อเพิ่มในทีม" aria-label="ค้นหาสมาชิก" className="grow" />
            <button className="btn sm">ค้นหา</button>
          </form>
          {sp.team === b.id && found && (found.items.filter((m) => m.id !== c.member.id).length ? (
            <ul className="list-plain stack-sm">{found.items.filter((m) => m.id !== c.member.id).slice(0, 10).map((m) => (
              <li key={m.id}><form action={teamAddAction} className="row">
                <input type="hidden" name="id" value={b.id} /><input type="hidden" name="memberId" value={m.id} />
                <span className="grow">{m.name}{m.gen ? ` · ${w.cohort} ${m.gen}` : ""}</span>
                <input name="role" placeholder="ตำแหน่ง" aria-label={`ตำแหน่งของ ${m.name}`} maxLength={60} required />
                <button className="btn pri sm">เพิ่มในทีม</button>
              </form></li>
            ))}</ul>) : <p className="muted sm">ไม่พบสมาชิก</p>)}
        </section>
      ))}
      {list.length < MAX_BIZ && <section className="card stack"><h2>เพิ่มธุรกิจใหม่</h2><BizForm b={{}} /></section>}
    </div>
  );
}
