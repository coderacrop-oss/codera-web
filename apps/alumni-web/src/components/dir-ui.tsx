"use client";
// Small interactive bits of the directory: selects that apply at once, the contact sheet,
// and the phone filter sheet.
import { useState } from "react";
import { Ic } from "./icons";
import { CloseBtn, Modal } from "./modal";

const LABEL: Record<string, [string, string]> = { line: ["LINE", "chat"], email: ["อีเมล", "mail"], phone: ["เบอร์โทร", "phone"], linkedin: ["LinkedIn", "globe"], facebook: ["Facebook", "globe"], website: ["เว็บไซต์", "globe"] };

export function AutoSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

export function ContactButton({ name, contacts }: { name: string; contacts: { kind: string; value: string }[] }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn sm" onClick={() => setOpen(true)} aria-haspopup="dialog"><Ic n="chat" size={16} />ติดต่อ</button>
      <Modal open={open} onClose={close} title={`ติดต่อ ${name}`}>
        <div className="row between"><h2>ติดต่อ {name}</h2><CloseBtn onClose={close} /></div>
        <p className="muted sm">แสดงเฉพาะช่องทางที่เจ้าของเปิดให้คุณเห็น</p>
        <div className="ct" style={{ marginTop: 14 }}>
          {(["line", "email", "phone"] as const).map((k) => { const c = contacts.find((x) => x.kind === k); return c
            ? <div key={k} className="r"><Ic n={LABEL[k][1]} /><b>{c.value}</b><button type="button" className="btn sm" onClick={() => { navigator.clipboard?.writeText(c.value); setCopied(k); }}>{copied === k ? "คัดลอกแล้ว" : "คัดลอก"}</button></div>
            : <div key={k} className="lock"><Ic n="lock" />{LABEL[k][0]} ซ่อนไว้</div>; })}
          {contacts.filter((c) => !["line", "email", "phone"].includes(c.kind)).map((c) => <div key={c.kind} className="r"><Ic n="globe" /><b>{c.value}</b><span /></div>)}
        </div>
        <p className="note" style={{ marginTop: 14 }}>ระบบไม่มีแชทในตัว ติดต่อผ่านช่องทางของสมาชิกโดยตรง</p>
      </Modal>
    </>
  );
}

export function FilterSheet({ count, active, children }: { count: number; active: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn fbtn" onClick={() => setOpen(true)} aria-haspopup="dialog"><Ic n="grid" />ตัวกรอง{active ? ` (${active})` : ""}</button>
      <Modal open={open} onClose={() => setOpen(false)} title="ตัวกรอง">
        <div className="row between"><h2>ตัวกรอง</h2><CloseBtn onClose={() => setOpen(false)} /></div>
        <form action="/directory" className="stackv" style={{ marginTop: 12 }}>
          {children}
          <div className="sheet-act"><a className="btn" href="/directory">ล้าง</a><button className="btn pri">แสดงผล ({count} คนตอนนี้)</button></div>
        </form>
      </Modal>
    </>
  );
}
