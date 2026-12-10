import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { PROVIDERS, settingsView } from "@/server/providers";
import { removeLineAction, removeMailAction, saveLineAction, saveMailAction, testLineAction, testMailAction } from "./actions";

export const metadata: Metadata = { title: "ตั้งค่าการส่ง" };
export const dynamic = "force-dynamic";
const when = (s: string | null) => (s ? new Date(s).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }) : "");

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sp = await searchParams;
  const c = await requireAdmin("/admin/settings");
  if (!c.owner) redirect("/admin");
  const v = await withTenant(c.tid, (tx) => settingsView(tx, c.tid));
  const fromM = /^(.*?)\s*<([^>]+)>$/.exec(v.mail?.from || "");
  const fromName = fromM ? fromM[1] : v.mail ? "" : c.cfg.brand.short, fromEmail = fromM ? fromM[2] : v.mail?.from || "";
  const cur = v.mail?.provider || "gmail";
  return (
    <>
      <div><h1>ตั้งค่า<em>การส่ง</em></h1><p className="muted sm" style={{ marginTop: 4 }}>ใส่ API key ของบัญชีอีเมลและ LINE OA ขององค์กรเอง ใช้แพ็กเกจฟรีได้ ระบบเก็บคีย์แบบเข้ารหัส และแสดงแค่ 4 ตัวท้าย</p></div>
      {sp.ok && <p className="ok" role="status">{sp.ok}</p>}
      {sp.e && <p className="err" role="alert">{sp.e}</p>}

      <section className="card stackv" id="mail" aria-label="อีเมล">
        <div className="row between"><h2 style={{ margin: 0 }}>อีเมล</h2>
          {v.mail ? <span className="pill p-ok">ใช้บัญชีขององค์กร · {PROVIDERS[v.mail.provider].name}</span> : v.platformMail ? <span className="pill p-n">ใช้บัญชีกลางของระบบ</span> : <span className="pill p-wait">ยังไม่ได้ตั้งค่า</span>}</div>
        <p className="sm muted" style={{ margin: 0 }}>ใช้ส่งรหัสยืนยันตอนสมัคร ใบเสร็จ และบรอดแคสต์ทางอีเมล</p>
        <form action={saveMailAction} className="stackv">
          <fieldset className="stackv" style={{ border: 0, padding: 0, margin: 0 }}><legend className="sm" style={{ marginBottom: 6 }}>ผู้ให้บริการ (ฟรีทุกเจ้า)</legend>
            <div className="provs">{(Object.keys(PROVIDERS) as (keyof typeof PROVIDERS)[]).map((k) => (
              <label key={k} className="prov"><input type="radio" name="provider" value={k} defaultChecked={cur === k} />
                <span><b>{PROVIDERS[k].name}</b><span className="sm muted">{PROVIDERS[k].free}</span>
                  <a className="sm" href={PROVIDERS[k].signup} target="_blank" rel="noreferrer">{k === "gmail" ? "สร้าง App Password ↗" : "สมัครฟรี ↗"}</a></span></label>))}</div>
          </fieldset>
          <div className="fg"><label className="f" htmlFor="m-name">ชื่อผู้ส่ง<input className="t" id="m-name" name="fromName" maxLength={60} defaultValue={fromName} placeholder="เช่น สมาคมศิษย์เก่า" /></label>
            <label className="f" htmlFor="m-from">อีเมลผู้ส่ง<input className="t" id="m-from" name="fromEmail" type="email" required maxLength={120} defaultValue={fromEmail} placeholder="ชื่อบัญชี@gmail.com" /></label></div>
          <label className="f" htmlFor="m-key">API key หรือ App Password ของ Gmail<input className="t" id="m-key" name="key" type="password" autoComplete="off" spellCheck={false}
            placeholder={v.mail ? v.mail.key : "วางคีย์ที่นี่"} /></label>
          {v.mail && <span className="sm muted">บันทึกคีย์ไว้แล้ว{v.mail.at ? ` เมื่อ ${when(v.mail.at)}` : ""} · เว้นช่อง API key ว่างไว้ถ้าไม่เปลี่ยนคีย์</span>}
          <div className="row"><button className="btn pri" id="mail-save">บันทึก</button>
            <button className="btn" formAction={testMailAction} formNoValidate id="mail-test">ส่งอีเมลทดสอบถึงฉัน</button>
            {v.mail && <button className="btn ghost" formAction={removeMailAction} formNoValidate>ลบ</button>}</div>
        </form>
        <details className="sm"><summary>วิธีเอา API key</summary>
          <ol className="howto">
            <li><b>Gmail:</b> เปิดยืนยันตัวตน 2 ขั้นของบัญชี Google ก่อน แล้วไปที่ <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a> ตั้งชื่อแอป เช่น Alumni กดสร้าง คัดลอกรหัส 16 ตัวมาวาง ช่องอีเมลผู้ส่งต้องเป็นอีเมล Gmail บัญชีนั้น</li>
            <li><b>Resend:</b> สมัคร แล้วไปที่ Domains เพิ่มโดเมนขององค์กร ใส่ DNS ตามที่บอกจนขึ้น Verified จากนั้นไปที่ API Keys กด Create (สิทธิ์ Sending access) คัดลอกคีย์ที่ขึ้นต้นด้วย re_</li>
            <li><b>Brevo:</b> สมัคร ยืนยันอีเมลผู้ส่งที่ Senders, Domains &amp; Dedicated IPs (ยืนยันโดเมนด้วยจะเข้ากล่องจดหมายดีกว่า) แล้วไปที่ SMTP &amp; API แท็บ API Keys กด Generate คัดลอกคีย์ที่ขึ้นต้นด้วย xkeysib-</li>
            <li>อีเมลผู้ส่งต้องเป็นโดเมนหรืออีเมลที่ยืนยันกับผู้ให้บริการแล้ว ไม่อย่างนั้นจะส่งไม่ออก</li>
          </ol></details>
      </section>

      <section className="card stackv" id="line" aria-label="LINE OA">
        <div className="row between"><h2 style={{ margin: 0 }}>LINE Official Account</h2>
          {v.line ? <span className="pill p-ok">เชื่อมแล้ว</span> : <span className="pill p-wait">ยังไม่เชื่อม</span>}</div>
        <p className="sm muted" style={{ margin: 0 }}>บรอดแคสต์ช่อง LINE จะส่งถึงทุกคนที่แอด LINE OA ขององค์กรเป็นเพื่อน แพ็กเกจฟรีส่งได้ 300 ข้อความต่อเดือน (นับ 1 ข้อความต่อเพื่อน 1 คน)</p>
        <form action={saveLineAction} className="stackv">
          <label className="f" htmlFor="l-token">Channel access token (long-lived)<input className="t" id="l-token" name="token" type="password" autoComplete="off" spellCheck={false} required
            placeholder={v.line ? v.line.token : "วาง token ที่นี่"} /></label>
          {v.line && <span className="sm muted">บันทึก token ไว้แล้ว{v.line.at ? ` เมื่อ ${when(v.line.at)}` : ""} · วาง token ใหม่เพื่อเปลี่ยน</span>}
          <div className="row"><button className="btn pri" id="line-save">ตรวจและบันทึก</button>
            {v.line && <button className="btn" formAction={testLineAction} formNoValidate id="line-test">ทดสอบการเชื่อมต่อ</button>}
            {v.line && <button className="btn ghost" formAction={removeLineAction} formNoValidate>ลบ</button>}</div>
        </form>
        <details className="sm"><summary>วิธีเอา Channel access token</summary>
          <ol className="howto">
            <li>สร้าง LINE OA ที่ <a href="https://manager.line.biz/" target="_blank" rel="noreferrer">LINE Official Account Manager</a> เลือกแพ็กเกจ Free (0 บาท)</li>
            <li>ไปที่ Settings &gt; Messaging API กด Enable Messaging API แล้วสร้าง Provider</li>
            <li>เปิด <a href="https://developers.line.biz/console/" target="_blank" rel="noreferrer">LINE Developers Console</a> เลือก channel ของ OA แท็บ Messaging API เลื่อนลงไปที่ Channel access token (long-lived) กด Issue แล้วคัดลอกมาวาง</li>
          </ol></details>
      </section>
      <p className="note">ถ้าไม่ตั้งค่าเอง ระบบจะใช้บัญชีอีเมลกลางของแพลตฟอร์ม (ถ้ามี) · บรอดแคสต์ที่ตั้งเวลาไว้จะใช้คีย์ใหม่ในรอบส่งถัดไป</p>
    </>
  );
}
