"use client";
// Business card (prototype .biz) that opens the detail sheet (prototype bizModal).
import Link from "next/link";
import { useState } from "react";
import type { BizCard } from "@/server/business";
import { Avatar } from "./avatar";
import { Ic } from "./icons";
import { CloseBtn, Modal } from "./modal";

const ext = (u: string) => (/^https:\/\//i.test(u) ? u : null);
const line = (v: string) => `https://line.me/R/ti/p/${encodeURIComponent(v.startsWith("@") ? v : "@" + v)}`;

export function BizCardView({ b, unit, role }: { b: BizCard; unit: string; role?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="biz" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <div className={b.imgs[0] ? "ph" : "ph empty"}>{b.imgs[0] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={b.imgs[0]} alt="" loading="lazy" /> : <span aria-hidden="true">{b.name.slice(0, 1)}</span>}</div>
        <div className="bd">
          <span className="pill p-n" style={{ justifySelf: "start" }}>{b.category}</span>
          <b>{b.name}</b>
          {b.detail && <span className="sm muted">{b.detail}</span>}
          <span className="sm">{role || <>โดย {b.owner.name}{unit ? ` · ${unit}` : ""}{b.ownerRole ? ` · ${b.ownerRole}` : ""}</>}</span>
        </div>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={b.name}>
        <div className="row between"><span className="pill p-n">{b.category}</span><CloseBtn onClose={() => setOpen(false)} /></div>
        <h2 style={{ fontSize: 24, marginTop: 8 }}>{b.name}</h2>
        {b.detail && <p className="muted pre">{b.detail}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {b.imgs.length > 0 && <div className="imgs">{b.imgs.map((src, i) => <img key={i} src={src} alt={`ภาพ ${i + 1}`} />)}</div>}
        <div className="sep" />
        <Link href={`/m/${b.owner.id}`} className="row" style={{ textDecoration: "none" }}><Avatar name={b.owner.name} src={b.owner.avatar} size={48} />
          <span><b>{b.owner.name}</b><br /><span className="sm muted">{[unit, b.ownerRole || b.owner.headline].filter(Boolean).join(" · ")}</span></span></Link>
        <div className="ct" style={{ marginTop: 14 }}>
          {b.phone && <div className="r"><Ic n="phone" /><a href={`tel:${b.phone.replace(/[^0-9+]/g, "")}`}>{b.phone}</a><span /></div>}
          {b.lineOa && <div className="r"><Ic n="chat" /><a href={line(b.lineOa)} target="_blank" rel="noopener noreferrer">LINE OA {b.lineOa}</a><span /></div>}
          {ext(b.website) && <div className="r"><Ic n="globe" /><a href={b.website} target="_blank" rel="noopener noreferrer">{b.website.replace(/^https:\/\//, "")}</a><span /></div>}
        </div>
        {b.team.filter((t) => t.ok).length > 0 && <><div className="sep" /><p className="b sm">หุ้นส่วนและทีม</p>
          <p className="sm muted">{b.team.filter((t) => t.ok).map((t, i) => <span key={t.id}>{i ? ", " : ""}<Link href={`/m/${t.memberId}`}>{t.name}</Link> ({t.role})</span>)}</p></>}
      </Modal>
    </>
  );
}
