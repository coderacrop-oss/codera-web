"use client";
import { useActionState, useState } from "react";
import type { Field } from "@/config/schema";
import { avatarAction, saveProfileAction, type SaveState } from "./actions";
import { Avatar } from "@/components/avatar";

const INPUT: Record<string, string> = { number: "number", date: "date", url: "url", phone: "tel" };
type Props = { init: Record<string, string>; fields: Field[]; contacts: [string, string][]; jobRows: number; eduRows: number };

export function ProfileForm({ init, fields, contacts, jobRows, eduRows }: Props) {
  const [s, act, pending] = useActionState<SaveState, FormData>(saveProfileAction, {});
  const v = (k: string) => s.values?.[k] ?? init[k] ?? "";
  const err = (k: string) => s.errors?.[k] && <span className="err" id={k + "-e"}>{s.errors[k]}</span>;
  const inp = (k: string, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label htmlFor={k}>{label}<input id={k} name={k} defaultValue={v(k)} aria-invalid={!!s.errors?.[k]} aria-describedby={s.errors?.[k] ? k + "-e" : undefined} {...extra} />{err(k)}</label>
  );
  return (
    <form action={act} className="stack" noValidate key={JSON.stringify(s.values || {})}>
      {s.errors && <p className="err" role="alert">ตรวจช่องที่มีข้อความสีแดง</p>}
      <section className="card stack" id="t-basic"><h2>ข้อมูลส่วนตัว</h2>
        <div className="grid2">{inp("fn", "ชื่อ *", { required: true, maxLength: 60 })}{inp("ln", "นามสกุล *", { required: true, maxLength: 60 })}</div>
        <div className="grid2">{inp("nick", "ชื่อเล่น", { maxLength: 40 })}{inp("city", "จังหวัดหรือเมืองที่อยู่", { maxLength: 60 })}</div>
        {inp("headline", "ตำแหน่งและที่ทำงานโดยย่อ", { maxLength: 120, placeholder: "เช่น Senior Engineer · Agoda" })}
        <label htmlFor="about">เกี่ยวกับฉัน<textarea id="about" name="about" rows={4} maxLength={1000} defaultValue={v("about")} /></label>
      </section>
      <section className="card stack" id="t-job"><h2>การทำงาน</h2>
        {Array.from({ length: jobRows }, (_, i) => (
          <div className="grid3" key={i}>{inp(`job_title_${i}`, `ตำแหน่ง ${i + 1}`, { maxLength: 80 })}{inp(`job_company_${i}`, "บริษัท", { maxLength: 80 })}
            <label className="check"><input type="checkbox" name={`job_current_${i}`} defaultChecked={v(`job_current_${i}`) === "on"} /> ปัจจุบัน</label></div>
        ))}
      </section>
      <section className="card stack" id="t-edu"><h2>การศึกษา</h2>
        {Array.from({ length: eduRows }, (_, i) => (
          <div className="grid3" key={i}>{inp(`edu_inst_${i}`, `สถาบัน ${i + 1}`, { maxLength: 120 })}{inp(`edu_deg_${i}`, "วุฒิและสาขา", { maxLength: 120 })}{inp(`edu_end_${i}`, "ปีที่จบ (พ.ศ.)", { inputMode: "numeric", maxLength: 4, size: 6 })}</div>
        ))}
      </section>
      <section className="card stack" id="t-contact"><h2>ช่องทางติดต่อ</h2><p className="muted sm">เลือกว่าใครเห็นแต่ละช่องได้ที่หน้า ความเป็นส่วนตัว ค่าเริ่มต้นคือเห็นเฉพาะรุ่นเดียวกัน</p>
        <div className="grid2">{contacts.map(([k, label]) => <div key={k}>{inp("ct_" + k, label, { maxLength: 120, type: k === "email" ? "email" : k === "phone" ? "tel" : "text" })}</div>)}</div>
      </section>
      {fields.length > 0 && <section className="card stack" id="t-extra"><h2>ข้อมูลเพิ่มเติม</h2>
        {fields.map((f) => {
          const k = "x_" + f.key;
          const common = { name: k, id: k, defaultValue: v(k), "aria-invalid": !!s.errors?.[k], "aria-describedby": s.errors?.[k] ? k + "-e" : undefined };
          return <label key={k} htmlFor={k}>{f.label}{f.required ? " *" : ""}
            {f.type === "select" ? <select {...common}><option value="">เลือก</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
              : f.type === "textarea" ? <textarea {...common} rows={3} maxLength={f.maxLength} />
              : <input {...common} type={INPUT[f.type] ?? "text"} min={f.min} max={f.max} maxLength={f.maxLength} />}
            {f.help && <span className="muted sm">{f.help}</span>}{err(k)}</label>;
        })}
      </section>}
      <div className="row savebar"><button className="btn pri" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button></div>
    </form>
  );
}

export function PhotoForm({ name, src, hasUpload }: { name: string; src: string | null; hasUpload: boolean }) {
  const [s, act, pending] = useActionState<SaveState, FormData>(avatarAction, {});
  const [file, setFile] = useState<string | null>(null);
  return (
    <form action={act} className="card me photo" encType="multipart/form-data">
      <label htmlFor="photo" className="drop" title="เลือกรูปโปรไฟล์">
        <Avatar name={name} src={src} size={112} />
        <span className="cam" aria-hidden="true">＋</span>
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
          onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)} aria-describedby={s.errors?.photo ? "photo-e" : "photo-h"} />
      </label>
      <div className="stack-sm">
        <b>รูปโปรไฟล์</b>
        <span className="muted sm" id="photo-h">{file ? `เลือกแล้ว: ${file}` : "แตะที่รูปเพื่อเลือกไฟล์ JPG PNG หรือ WebP ไม่เกิน 5 MB"}</span>
        {s.errors?.photo && <span className="err" id="photo-e" role="alert">{s.errors.photo}</span>}
        <div className="row"><button className="btn pri sm" disabled={pending}>{pending ? "กำลังอัปโหลด…" : "อัปโหลดรูป"}</button>
          {hasUpload && <button className="btn ghost sm" name="remove" value="1" disabled={pending}>ลบรูป</button>}</div>
      </div>
    </form>
  );
}
