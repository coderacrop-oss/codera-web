"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ic } from "@/components/icons";
import { importRosterAction } from "./actions";

const BATCH = 2000;
/** Find an ID (3–30 letters/digits with at least one digit) and an optional cohort number on each line. */
async function hashRoster(text: string, tid: string) {
  const rows: { hash: string; gen: number | null }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const c = line.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ""));
    const sid = c.find((x) => /^[0-9A-Za-z-]{3,30}$/.test(x) && /\d/.test(x));
    if (!sid) continue;
    const g = c.find((x) => x !== sid && /^\d{1,3}$/.test(x));
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${tid}:${sid}`));
    rows.push({ hash: Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join(""), gen: g ? Number(g) : null });
  }
  return rows;
}

export function RosterImport({ tid }: { tid: string }) {
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function onFile(f: File | undefined) {
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { setMsg({ err: "บันทึกไฟล์ Excel เป็น .csv ก่อน (ไฟล์ > บันทึกเป็น > CSV UTF-8) แล้วเลือกใหม่" }); return; }
    setBusy(true); setMsg({ ok: `${f.name} · กำลังแปลงรหัสเป็นค่าแฮชในเครื่องของคุณ…` });
    try {
      const rows = await hashRoster(await f.text(), tid);
      if (!rows.length) throw new Error("ไม่พบคอลัมน์รหัสในไฟล์");
      let added = 0, ok = 0, skipped = 0, total = 0;
      for (let i = 0; i < rows.length; i += BATCH) {
        const r = await importRosterAction(rows.slice(i, i + BATCH), f.name.slice(0, 80));
        if (r.error) throw new Error(r.error);
        added += r.added || 0; ok += r.ok || 0; skipped += r.skipped || 0; total = r.total || total;
      }
      setMsg({ ok: `${f.name} · อ่านได้ ${ok.toLocaleString("th-TH")} รหัส เพิ่มใหม่ ${added.toLocaleString("th-TH")}${skipped ? ` ข้าม ${skipped} แถว` : ""} · ในระบบรวม ${total.toLocaleString("th-TH")} รหัส` });
      router.refresh();
    } catch (e) { setMsg({ err: (e as Error).message }); }
    setBusy(false);
  }
  return (
    <>
      <label className="drop" htmlFor="roster" style={{ aspectRatio: "auto", minHeight: 140 }}><Ic n="up" /><b>ลากไฟล์มาวาง หรือกดเลือก</b>
        <span>ไฟล์ .csv แต่ละแถวมีรหัส{" "}และใส่รุ่นในอีกคอลัมน์ได้ ระบบแปลงรหัสเป็นค่าแฮชในเครื่องของคุณก่อนส่ง ไม่เก็บชื่อหรือรหัสจริง</span>
        <input id="roster" type="file" accept=".csv,text/csv" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} /></label>
      {msg.ok ? <p className="ok" role="status">{msg.ok}</p> : msg.err ? <p className="err" role="alert">{msg.err}</p> : <p className="note">ยังไม่ได้เลือกไฟล์</p>}
    </>
  );
}
