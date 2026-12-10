"use client";
// Live preview of the message as the sender will see it (prototype .bprev).
import { useEffect, useState } from "react";

export function BcPreview({ first, gen, img }: { first: string; gen: string; img: string }) {
  const [v, setV] = useState({ s: "", body: "", btn: "" });
  useEffect(() => {
    const f = document.getElementById("bcform");
    const read = () => setV({ s: (document.getElementById("subject") as HTMLInputElement)?.value || "", body: (document.getElementById("body") as HTMLTextAreaElement)?.value || "", btn: (document.getElementById("btn") as HTMLInputElement)?.value || "" });
    f?.addEventListener("input", read);
    return () => f?.removeEventListener("input", read);
  }, []);
  const pers = (t: string) => t.replaceAll("{ชื่อ}", first).replaceAll("{รุ่น}", gen);
  return (
    <div className="bprev" aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" />
      <div><b>{pers(v.s) || <span className="muted">หัวข้อ</span>}</b><p className="sm pre">{pers(v.body) || <span className="muted">ข้อความจะแสดงตรงนี้</span>}</p>
        {v.btn && <span className="btn pri sm" style={{ marginTop: 8 }}>{v.btn}</span>}</div>
    </div>
  );
}
