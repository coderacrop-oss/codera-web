import Link from "next/link";
import type { BizCard } from "@/server/business";

const ext = (u: string) => /^https:\/\//i.test(u) ? u : null;

export function BizCardView({ b, cohort }: { b: BizCard; cohort: string }) {
  return (
    <article className="card biz">
      {b.imgs.length > 0 ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="bcov" src={b.imgs[0]} alt={b.name} loading="lazy" />
        : <div className="bcov ph" aria-hidden="true">{b.name.slice(0, 1)}</div>}
      {b.imgs.length > 1 && <div className="biz-imgs">{b.imgs.slice(1).map((src, i) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={src} alt="" loading="lazy" />)}</div>}
      <div className="stack-sm">
        <span className="pill">{b.category}</span>
        <h3>{b.name}</h3>
        <p className="muted sm"><Link href={`/m/${b.owner.id}`}>{b.owner.name}</Link>{b.owner.gen ? ` · ${cohort} ${b.owner.gen}` : ""}{b.ownerRole ? ` · ${b.ownerRole}` : ""}</p>
        {b.detail && <p className="pre sm">{b.detail}</p>}
        <p className="row sm">
          {b.phone && <a href={`tel:${b.phone.replace(/[^0-9+]/g, "")}`}>{b.phone}</a>}
          {b.lineOa && <a href={`https://line.me/R/ti/p/${encodeURIComponent(b.lineOa.startsWith("@") ? b.lineOa : "@" + b.lineOa)}`} target="_blank" rel="noopener noreferrer">LINE {b.lineOa}</a>}
          {ext(b.website) && <a href={b.website} target="_blank" rel="noopener noreferrer">เว็บไซต์</a>}
        </p>
        {b.team.filter((t) => t.ok).length > 0 && <p className="sm muted">ทีม: {b.team.filter((t) => t.ok).map((t, i) => <span key={t.id}>{i ? ", " : ""}<Link href={`/m/${t.memberId}`}>{t.name}</Link> ({t.role})</span>)}</p>}
      </div>
    </article>
  );
}
