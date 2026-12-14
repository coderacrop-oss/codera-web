"use client";
import { useActionState, useState } from "react";
import { deleteAccountAction, type DeleteState } from "./actions";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [s, act, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, {});
  if (!open) return <button type="button" className="btn danger" onClick={() => setOpen(true)}>ลบบัญชีของฉัน</button>;
  return (
    <form action={act} className="stack danger-box">
      <p><b>ลบแล้วกู้คืนไม่ได้</b> ระบบจะลบโปรไฟล์ ช่องทางติดต่อ งาน ธุรกิจ และสิทธิ์ผู้ดูแลของคุณ ส่วนข้อมูลการบริจาคและใบเสร็จต้องเก็บไว้ตามกฎหมายภาษี</p>
      <label htmlFor="confirm">พิมพ์คำว่า ลบบัญชี เพื่อยืนยัน<input id="confirm" name="confirm" autoComplete="off" /></label>
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <div className="row"><button className="btn danger" disabled={pending}>{pending ? "กำลังลบ…" : "ยืนยันลบบัญชี"}</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>ยกเลิก</button></div>
    </form>
  );
}
