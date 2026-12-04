"use client";
// Edit profile with the prototype's tabs. Every tab lives in one form, so one save keeps all of it;
// hidden tabs still submit. After a failed save the first tab with an error opens.
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import type { Field } from "@/config/schema";
import { avatarAction, saveProfileAction, type SaveState } from "./actions";
import { Avatar } from "@/components/avatar";
import { Ic } from "@/components/icons";
import type { Tab } from "@/components/edit-shell";

const INPUT: Record<string, string> = { number: "number", date: "date", url: "url", phone: "tel" };
const TAB_OF = (k: string) => (/^(job_|exp)/.test(k) ? "work" : /^(edu_|room)/.test(k) ? "edu" : /^ct_/.test(k) ? "ct" : "me");
type Props = {
  init: Record<string, string>; fields: Field[]; contacts: [string, string][]; jobRows: number; eduRows: number; tabs: Tab[]; tab: string; memberId: string;
  photo: { name: string; src: string | null; hasUpload: boolean }; gen: string; rooms: number[] | null; cohort: string; room: string; expAll: string[]; expMine: string[];
};

export function ProfileForm(pr: Props) {
  const { init, fields, contacts, jobRows, eduRows } = pr;
  const [s, act, pending] = useActionState<SaveState, FormData>(saveProfileAction, {});
  const [ph, phAct, phPending] = useActionState<SaveState, FormData>(avatarAction, {});
  const [tab, setTab] = useState(pr.tab);
  const [file, setFile] = useState<string | null>(null);
  const [exp, setExp] = useState<string[]>(pr.expMine);
  useEffect(() => { const k = Object.keys(s.errors || {})[0]; if (k) setTab(TAB_OF(k)); }, [s]);
  useEffect(() => { if (ph.errors) setTab("me"); }, [ph]);
  const v = (k: string) => s.values?.[k] ?? init[k] ?? "";
  const err = (k: string) => s.errors?.[k] && <span className="err" id={k + "-e"}>{s.errors[k]}</span>;
  const inp = (k: string, label: React.ReactNode, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="f" htmlFor={k}>{label}<input className="t" id={k} name={k} defaultValue={v(k)} aria-invalid={!!s.errors?.[k]} aria-describedby={s.errors?.[k] ? k + "-e" : undefined} {...extra} />{err(k)}</label>
  );
  const panel = (k: string) => ({ role: "tabpanel", id: "tp-" + k, hidden: tab !== k, className: "stackv" });
  return (
    <>
      <div className="tabs" role="tablist" style={{ padding: "0 12px" }}>
        {pr.tabs.map((t) => t.href.startsWith("/profile/edit")
          ? <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} aria-controls={"tp-" + t.k} onClick={() => setTab(t.k)}>{t.label}</button>
          : <Link key={t.k} href={t.href}>{t.label}</Link>)}
      </div>
      <form id="photoform" action={phAct} encType="multipart/form-data" hidden />
      <form action={act} className="stackv" noValidate key={JSON.stringify(s.values || {})} style={{ padding: 20 }}>
        {s.errors && <p className="err" role="alert">ตรวจช่องที่มีข้อความสีแดง</p>}
        <div {...panel("me")}>
          <div className="fg avr">
            <div className="me"><p className="b sm" style={{ marginBottom: 6 }}>รูปโปรไฟล์ 1 รูป</p>
              <label className="drop round" htmlFor="photo">{pr.photo.src ? <Avatar name={pr.photo.name} src={pr.photo.src} size={176} /> : <><Ic n="up" /><span>เลือกรูป</span></>}
                <input id="photo" name="photo" type="file" form="photoform" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)}
                  aria-describedby={ph.errors?.photo ? "photo-e" : "photo-h"} /></label>
              <p className="note" id="photo-h" style={{ marginTop: 6 }}>{file ? `เลือกแล้ว: ${file}` : "แตะที่วงกลมเพื่อเลือกรูป"}</p>
              {ph.errors?.photo && <span className="err" id="photo-e" role="alert">{ph.errors.photo}</span>}
              <div className="row" style={{ marginTop: 6 }}><button className="btn pri sm" form="photoform" disabled={phPending}>{phPending ? "กำลังอัปโหลด…" : "อัปโหลดรูป"}</button>
                {pr.photo.hasUpload && <button className="btn ghost sm" form="photoform" name="remove" value="1" disabled={phPending}>ลบรูป</button>}</div></div>
            <div className="stackv">
              <div className="fg">{inp("fn", "ชื่อ *", { required: true, maxLength: 60 })}{inp("ln", "นามสกุล *", { required: true, maxLength: 60 })}</div>
              <div className="fg">{inp("nick", "ชื่อเล่น", { maxLength: 40 })}{inp("city", "จังหวัดที่อยู่", { maxLength: 60 })}</div>
              {inp("headline", <>พาดหัว<span className="h">แสดงใต้ชื่อในทำเนียบ</span></>, { maxLength: 120, placeholder: "เช่น Product Manager · Agoda" })}
            </div>
          </div>
          <label className="f" htmlFor="about">เกี่ยวกับ<textarea className="t" id="about" name="about" maxLength={1000} defaultValue={v("about")} /></label>
          {fields.map((f) => {
            const k = "x_" + f.key;
            const common = { name: k, id: k, defaultValue: v(k), className: "t", "aria-invalid": !!s.errors?.[k], "aria-describedby": s.errors?.[k] ? k + "-e" : undefined };
            return <label key={k} className="f" htmlFor={k}>{f.label}{f.required ? " *" : ""}{f.help && <span className="h">{f.help}</span>}
              {f.type === "select" ? <select {...common}><option value="">เลือก</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                : f.type === "textarea" ? <textarea {...common} maxLength={f.maxLength} />
                : <input {...common} type={INPUT[f.type] ?? "text"} min={f.min} max={f.max} maxLength={f.maxLength} />}{err(k)}</label>;
          })}
          <p className="note">ไฟล์ JPG PNG หรือ WebP ไม่เกิน 5 MB ระบบตรวจชนิดไฟล์ก่อนเก็บ</p>
        </div>
        <div {...panel("edu")}>
          <div className="fg">
            <label className="f">{pr.cohort}<select className="t" disabled defaultValue={pr.gen}><option value={pr.gen}>{pr.gen ? `${pr.cohort} ${pr.gen}` : "ยังไม่ได้ระบุ"}</option></select></label>
            {pr.rooms && <label className="f" htmlFor="room">{pr.room}<select className="t" id="room" name="room" defaultValue={v("room")}><option value="">ไม่ระบุ</option>{pr.rooms.map((r) => <option key={r} value={r}>{pr.room} {r}</option>)}</select></label>}
          </div>
          <p className="note">เปลี่ยน{pr.cohort}ได้โดยผู้ดูแลเท่านั้น</p>
          <div className="sep" /><h3>การศึกษาต่อ</h3>
          {Array.from({ length: eduRows }, (_, i) => (
            <div className="fg" key={i}>{inp(`edu_inst_${i}`, `สถาบัน ${i + 1}`, { maxLength: 120 })}
              <div className="fg two">{inp(`edu_deg_${i}`, "วุฒิและสาขา", { maxLength: 120 })}{inp(`edu_end_${i}`, "ปีที่จบ (พ.ศ.)", { inputMode: "numeric", maxLength: 4 })}</div></div>
          ))}
        </div>
        <div {...panel("work")}>
          {Array.from({ length: jobRows }, (_, i) => (
            <div className="stackv" key={i}>{i > 0 && <div className="sep" style={{ margin: 0 }} />}
              <div className="fg">{inp(`job_company_${i}`, i ? `บริษัท ${i + 1}` : "บริษัท", { maxLength: 80 })}{inp(`job_title_${i}`, "ตำแหน่ง", { maxLength: 80 })}
                {inp(`job_start_${i}`, "เริ่มงาน", { type: "month" })}{inp(`job_end_${i}`, <>ถึง<span className="h">ว่างไว้ถ้ายังทำอยู่</span></>, { type: "month" })}</div>
              {inp(`job_ind_${i}`, "ประเภทธุรกิจ", { maxLength: 60, list: "inds", placeholder: "เช่น เทคโนโลยี การเงิน การแพทย์" })}
            </div>
          ))}
          <label className="f">ความเชี่ยวชาญ<span className="h">เลือกได้สูงสุด 5 ข้อ ใช้ในการค้นหา</span></label>
          <div className="row">{[...new Set([...pr.expAll, ...exp])].map((e) => <button key={e} type="button" className="chip" aria-pressed={exp.includes(e)}
            onClick={() => setExp((x) => (x.includes(e) ? x.filter((y) => y !== e) : x.length < 5 ? [...x, e] : x))}>{e}</button>)}</div>
          {exp.map((e) => <input key={e} type="hidden" name="exp" value={e} />)}
          {exp.length < 5 && <label className="f" htmlFor="exp_new">เพิ่มความเชี่ยวชาญใหม่<input className="t" id="exp_new" placeholder="พิมพ์แล้วกด Enter" maxLength={40}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const t = e.currentTarget.value.trim(); if (t && !exp.includes(t)) setExp((x) => [...x, t].slice(0, 5)); e.currentTarget.value = ""; } }} /></label>}
          {err("exp")}
        </div>
        <div {...panel("ct")}>
          <p className="muted sm">เลือกว่าใครเห็นแต่ละช่องได้ที่แท็บความเป็นส่วนตัว ค่าเริ่มต้นคือเห็นเฉพาะ{pr.cohort}เดียวกัน</p>
          <div className="fg">{contacts.map(([k, label]) => <div key={k}>{inp("ct_" + k, label, { maxLength: 120, type: k === "email" ? "email" : k === "phone" ? "tel" : "text" })}</div>)}</div>
        </div>
        <div className="row savebar"><Link className="btn" href={`/m/${pr.memberId}`}>ยกเลิก</Link><button className="btn pri" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button></div>
      </form>
    </>
  );
}
