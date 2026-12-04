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
  const pages = Math.max(1, Math.ceil(r.total / 48));
  const genLink = (g: number | null) => "/directory?" + new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(g ? { gen: String(g) } : {}) });
  return (
    <div className="gf">
      <aside className="card flt" aria-label="ตัวกรอง">
        <div className="row between"><h2>ตัวกรอง</h2>{(sp.q || gen) && <Link className="sm" href="/directory">ล้าง</Link>}</div>
        <form className="stack-sm" role="search">
          {gen && <input type="hidden" name="gen" value={gen} />}
          <label>ชื่อ บริษัท หรือคำค้น<input name="q" defaultValue={sp.q} placeholder="พิมพ์เพื่อค้นหา" /></label>
          <button className="btn pri sm">ค้นหา</button>
        </form>
        {gens.length > 0 && <div className="stack-sm"><span className="lab">{w.cohort}</span>
          <div className="gchips">{gens.map((g) => <Link key={g} href={genLink(gen === g ? null : g)} className={gen === g ? "gc on" : "gc"} aria-current={gen === g ? "true" : undefined}>{g}</Link>)}</div></div>}
      </aside>
      <div className="stack">
        <div><span className="eyebrow">MEMBER DIRECTORY</span><h1>ทำเนียบ<em>{w.member}</em></h1>
          <p className="muted sm" aria-live="polite">พบ {r.total.toLocaleString("th-TH")} คน · เห็นข้อมูลติดต่อตามที่แต่ละคนเปิดไว้</p></div>
        {r.items.length === 0 ? <p className="card empty">ไม่พบ{w.member}ที่ตรงกับคำค้น</p> : (
          <ul className="rlist list-plain">
            {r.items.map((m) => (
              <li key={m.id} className="ri">
                <Avatar name={m.name} src={m.avatar} size={56} />
                <div className="grow"><Link className="person nm" href={`/m/${m.id}`}>{m.name}{m.nick ? ` (${m.nick})` : ""}</Link>
                  <p className="sm muted">{m.headline || "\u00a0"}</p>
                  <div className="tags">{m.gen && <span className="pill good">{w.cohort} {m.gen}</span>}{m.city && <span className="pill">{m.city}</span>}</div></div>
                <Link className="btn ink sm" href={`/m/${m.id}`} tabIndex={-1} aria-hidden="true">ดูโปรไฟล์</Link>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && <nav className="pager" aria-label="หน้า">
          {page > 0 && <Link href={link(page - 1)} aria-label="ก่อนหน้า">‹</Link>}
          {Array.from({ length: pages }, (_, i) => i).slice(Math.max(0, page - 5), page + 6).map((i) => <Link key={i} href={link(i)} aria-current={i === page ? "page" : undefined}>{i + 1}</Link>)}
          {page + 1 < pages && <Link href={link(page + 1)} aria-label="ถัดไป">›</Link>}
        </nav>}
      </div>
    </div>
  );
}
