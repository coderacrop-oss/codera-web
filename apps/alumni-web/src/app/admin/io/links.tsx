"use client";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { makeLinksAction } from "./actions";

const BATCH = 2000;
type Row = { cells: string[]; hash: string; gen: number | null };

/** Same column rules as the roster import: an ID (3–30 letters/digits with a digit) and an optional cohort. */
async function readRows(text: string, tid: string): Promise<{ head: string[] | null; rows: Row[] }> {
  const rows: Row[] = [];
  let head: string[] | null = null;
  for (const line of text.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const c = line.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ""));
    const sid = c.find((x) => /^[0-9A-Za-z-]{3,30}$/.test(x) && /\d/.test(x));
    if (!sid) { if (!rows.length && !head) head = c; continue; }
    const g = c.find((x) => x !== sid && /^\d{1,3}$/.test(x));
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${tid}:${sid}`));
    rows.push({ cells: c, hash: Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join(""), gen: g ? Number(g) : null });
  }
  return { head, rows };
}
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function LinkMaker({ tid }: { tid: string }) {
  const [days, setDays] = useState(90);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [file, setFile] = useState<{ name: string; url: string } | null>(null);
  async function onFile(f: File | undefined) {
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { setMsg({ err: "บันทึกไฟล์ Excel เป็น .csv ก่อน (ไฟล์ > บันทึกเป็น > CSV UTF-8) แล้วเลือกใหม่" }); return; }
    setBusy(true); setFile(null); setMsg({ ok: `${f.name} · กำลังสร้างลิงก์…` });
    try {
      const { head, rows } = await readRows(await f.text(), tid);
      if (!rows.length) throw new Error("ไม่พบคอลัมน์รหัสในไฟล์");
      const tokens: string[] = [];
      for (let i = 0; i < rows.length; i += BATCH) {
        const r = await makeLinksAction(rows.slice(i, i + BATCH).map(({ hash, gen }) => ({ hash, gen })), days);
        if (r.error || !r.tokens) throw new Error(r.error || "สร้างลิงก์ไม่สำเร็จ");
        tokens.push(...r.tokens);
      }
      const out = [[...(head || rows[0].cells.map((_, i) => `คอลัมน์ ${i + 1}`)), "ลิงก์ส่วนตัว"].map(csvCell).join(",")]
        .concat(rows.map((r, i) => [...r.cells, `${location.origin}/i/${tokens[i]}`].map(csvCell).join(",")));
      const url = URL.createObjectURL(new Blob(["﻿" + out.join("\r\n")], { type: "text/csv;charset=utf-8" }));
      setFile({ name: f.name.replace(/\.csv$/i, "") + "-links.csv", url });
      setMsg({ ok: `สร้างลิงก์ ${rows.length.toLocaleString("th-TH")} ลิงก์ ใช้ได้ ${days} วัน` });
    } catch (e) { setMsg({ err: (e as Error).message }); }
    setBusy(false);
  }
  return (
    <>
      <label className="f" htmlFor="link-days">อายุลิงก์<select className="t" id="link-days" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={30}>30 วัน</option><option value={90}>90 วัน</option><option value={365}>1 ปี</option></select></label>
      <label className="drop" htmlFor="linkfile" style={{ aspectRatio: "auto", minHeight: 120 }}><Ic n="up" /><b>เลือกไฟล์รายชื่อ .csv</b>
        <span>ไฟล์เดียวกับที่ใช้นำเข้า ระบบแปลงรหัสเป็นค่าแฮชในเครื่องคุณ แล้วคืนไฟล์เดิมที่เพิ่มคอลัมน์ลิงก์</span>
        <input id="linkfile" type="file" accept=".csv,text/csv" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} /></label>
      {msg.ok ? <p className="ok" role="status">{msg.ok}</p> : msg.err ? <p className="err" role="alert">{msg.err}</p> : null}
      {file && <a className="btn ink" style={{ justifySelf: "start" }} href={file.url} download={file.name}><Ic n="down" size={16} />ดาวน์โหลดไฟล์ลิงก์</a>}
    </>
  );
}
