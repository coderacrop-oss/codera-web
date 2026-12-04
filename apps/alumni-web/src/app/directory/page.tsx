import type { Metadata } from "next";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { searchMembers } from "@/server/members";
import { genOf } from "@/server/rules";
import { Avatar } from "@/components/avatar";

export const metadata: Metadata = { title: "ทำเนียบ" };
export const dynamic = "force-dynamic";

export default async function Directory({ searchParams }: { searchParams: Promise<{ q?: string; gen?: string; p?: string }> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const c = await requireMember("/directory" + (qs ? "?" + qs : ""));
  const w = allTerms(c.cfg);
  const gen = Number(sp.gen) || null;
  const page = Math.max(0, Number(sp.p) || 0);
  const [units, r] = await withTenant(c.tid, (tx) => Promise.all([
    tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } }),
    searchMembers(tx, c.tid, sp.q || "", gen, page),
  ]));
  const gens = units.map((u) => genOf(u.id)).filter((g): g is number => !!g);
  const link = (p: number) => "/directory?" + new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(gen ? { gen: String(gen) } : {}), p: String(p) });
  return (
    <div className="stack">
      <h1>{w.members}</h1>
      <form className="search" role="search">
        <input name="q" defaultValue={sp.q} placeholder="ค้นหาชื่อ ชื่อเล่น งาน หรือจังหวัด" aria-label="ค้นหา" />
        <select name="gen" defaultValue={gen ?? ""} aria-label={w.cohort}><option value="">ทุก{w.cohort}</option>{gens.map((g) => <option key={g} value={g}>{w.cohort} {g}</option>)}</select>
        <button className="btn pri">ค้นหา</button>
      </form>
      <p className="muted sm" aria-live="polite">พบ {r.total.toLocaleString("th-TH")} คน</p>
      {r.items.length === 0 ? <p className="card muted">ไม่พบ{w.member}ที่ตรงกับคำค้น</p> : (
        <ul className="grid cards">
          {r.items.map((m) => (
            <li key={m.id}><Link className="card person" href={`/m/${m.id}`}>
              <Avatar name={m.name} src={m.avatar} />
              <span><b>{m.name}{m.nick ? ` (${m.nick})` : ""}</b>
                <span className="muted sm">{[m.gen ? `${w.cohort} ${m.gen}` : null, m.headline, m.city].filter(Boolean).join(" · ")}</span></span>
            </Link></li>
          ))}
        </ul>
      )}
      <div className="row">
        {page > 0 && <Link className="btn" href={link(page - 1)}>ก่อนหน้า</Link>}
        {(page + 1) * 48 < r.total && <Link className="btn" href={link(page + 1)}>ถัดไป</Link>}
      </div>
    </div>
  );
}
