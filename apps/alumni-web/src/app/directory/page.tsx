import type { Metadata } from "next";
import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { dirOptions, PER_PAGE, searchMembers } from "@/server/members";
import { genOf } from "@/server/rules";
import { hasRooms, unitLabel } from "@/server/shell";
import { Avatar } from "@/components/avatar";
import { Ic } from "@/components/icons";
import { AutoSelect, ContactButton, FilterSheet } from "@/components/dir-ui";

export const metadata: Metadata = { title: "ทำเนียบ" };
export const dynamic = "force-dynamic";

type SP = { q?: string; gen?: string; room?: string; co?: string; ind?: string; exp?: string; p?: string };

export default async function Directory({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const c = await requireMember("/directory" + (qs ? "?" + qs : ""));
  const w = allTerms(c.cfg), rooms = hasRooms(c.cfg);
  const gen = Number(sp.gen) || null, room = rooms ? Number(sp.room) || null : null;
  const page = Math.max(0, Number(sp.p) || 0);
  const viewer = { roles: c.roles, gen: c.gen, memberId: c.member.id };
  const f = { q: sp.q || "", gen, room, co: sp.co || "", ind: sp.ind || "", exp: sp.exp || "" };
  const [units, r, opt] = await withTenant(c.tid, (tx) => Promise.all([
    tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "asc" } }),
    searchMembers(tx, c.tid, f, page, viewer),
    dirOptions(tx, c.tid),
  ]));
  const gens = units.map((u) => genOf(u.id)).filter((g): g is number => !!g);
  const used = await withTenant(c.tid, (tx) => tx.member.findMany({ where: { tenantId: c.tid, status: "ACTIVE", listed: true, deletedAt: null }, select: { extra: true } }));
  const gensUsed = gens.filter((g) => used.some((m) => Number((m.extra as Record<string, unknown>)?.gen) === g));
  const roomsUsed = [...new Set(used.map((m) => Number((m.extra as Record<string, unknown>)?.room)).filter(Boolean))].sort((a, b) => a - b);
  const url = (o: Partial<typeof f> & { p?: number }) => {
    const v = { ...f, ...o };
    return "/directory?" + new URLSearchParams(Object.entries({ q: v.q, gen: v.gen ? String(v.gen) : "", room: v.room ? String(v.room) : "", co: v.co, ind: v.ind, exp: v.exp, p: o.p ? String(o.p) : "" }).filter(([, x]) => x) as [string, string][]);
  };
  const pages = Math.max(1, Math.ceil(r.total / PER_PAGE));
  const nF = [gen, room, f.co, f.ind, f.exp].filter(Boolean).length;
  const hidden = (skip: string[]) => Object.entries({ q: f.q, gen: gen ? String(gen) : "", room: room ? String(room) : "", co: f.co, ind: f.ind, exp: f.exp })
    .filter(([k, v]) => v && !skip.includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  const sel = (k: "co" | "ind" | "exp", label: string, opts: string[], auto: boolean) => {
    const S = auto ? AutoSelect : "select";
    return <label className="f">{label}<S className="t" name={k} defaultValue={f[k]}><option value="">ทั้งหมด</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</S></label>;
  };
  return (
    <div className="gf">
      <aside className="card flt sticky d-only" aria-label="ตัวกรอง">
        <div className="row between"><h2>ตัวกรอง</h2><Link className="lnk sm" href="/directory">ล้าง</Link></div>
        <form className="stackv" role="search" action="/directory">
          {hidden(["q", "co", "ind", "exp"])}
          <label className="f">ชื่อ บริษัท หรือคำค้น<input className="t" name="q" defaultValue={f.q} placeholder="พิมพ์เพื่อค้นหา" /></label>
          {gensUsed.length > 0 && <div className="fgrp"><span className="fl">{w.cohort}</span><div className="cg">{gensUsed.map((g) => <Link key={g} className="chip xs" aria-pressed={gen === g} href={url({ gen: gen === g ? null : g, room: null })}>{g}</Link>)}</div></div>}
          {rooms && roomsUsed.length > 0 && <div className="fgrp"><span className="fl">{w.room}</span><div className="cg">{roomsUsed.map((x) => <Link key={x} className="chip xs" aria-pressed={room === x} href={url({ room: room === x ? null : x })}>{x}</Link>)}</div></div>}
          {opt.companies.length > 0 && sel("co", "บริษัท", opt.companies, true)}
          {opt.industries.length > 0 && sel("ind", "ประเภทธุรกิจ", opt.industries, true)}
          {opt.expertise.length > 0 && sel("exp", "ความเชี่ยวชาญ", opt.expertise, true)}
          <button className="sr">ค้นหา</button>
        </form>
      </aside>
      <section>
        <div className="row between" style={{ marginBottom: 12 }}><div><span className="eyebrow">MEMBER DIRECTORY</span><h1>ทำเนียบ<em>{w.member}</em></h1>
          <p className="muted" style={{ marginTop: 4 }} aria-live="polite">พบ {r.total.toLocaleString("th-TH")} คน · เห็นข้อมูลติดต่อตามที่แต่ละคนเปิดไว้</p></div></div>
        <div className="mbar m-only">
          <form className="msearch" role="search" action="/directory">{hidden(["q"])}<Ic n="users" /><label className="sr" htmlFor="mq">ค้นหา</label><input id="mq" name="q" type="search" defaultValue={f.q} placeholder="ชื่อ บริษัท หรือความเชี่ยวชาญ" /></form>
          <FilterSheet count={r.total} active={nF}>
            {f.q && <input type="hidden" name="q" value={f.q} />}
            <div className="fg two">
              <label className="f">{w.cohort}<select className="t" name="gen" defaultValue={gen ?? ""}><option value="">ทั้งหมด</option>{gensUsed.map((g) => <option key={g} value={g}>{w.cohort} {g}</option>)}</select></label>
              {rooms && <label className="f">{w.room}<select className="t" name="room" defaultValue={room ?? ""}><option value="">ทั้งหมด</option>{roomsUsed.map((x) => <option key={x} value={x}>{w.room} {x}</option>)}</select></label>}
            </div>
            {opt.industries.length > 0 && sel("ind", "ประเภทธุรกิจ", opt.industries, false)}
            {opt.expertise.length > 0 && sel("exp", "ความเชี่ยวชาญ", opt.expertise, false)}
            {opt.companies.length > 0 && sel("co", "บริษัท", opt.companies, false)}
          </FilterSheet>
        </div>
        <div className="rlist">
          {r.items.length ? r.items.map((m) => (
            <article key={m.id} className="ri">
              <Avatar name={m.name} src={m.avatar} size={56} />
              <div><Link href={`/m/${m.id}`} className="b person" style={{ textDecoration: "none" }}>{m.name}{m.nick ? ` (${m.nick})` : ""}</Link>
                <p className="sm">{m.headline || " "}</p>
                <div className="tags">{m.gen && <span className="pill p-ok">{unitLabel(c.cfg, m.gen, m.room)}</span>}{m.ind && <span className="pill p-n">{m.ind}</span>}
                  {m.exp.map((e) => <span key={e} className="pill p-n">{e}</span>)}{!m.ind && !m.exp.length && m.city && <span className="pill p-n">{m.city}</span>}</div></div>
              <div className="act row">
                {m.contacts.length ? <ContactButton name={m.name} contacts={m.contacts} /> : <span className="vis" title="ไม่เปิดช่องทางติดต่อ"><Ic n="lock" /><span className="d-only">ไม่เปิดช่องทางติดต่อ</span></span>}
                <Link className="btn sm ink d-only" href={`/m/${m.id}`}>ดูโปรไฟล์</Link>
              </div>
            </article>
          )) : <div className="card empty"><h3>ไม่พบ{w.member}ตามเงื่อนไขนี้</h3><p className="sm" style={{ marginTop: 6 }}>ลองลดตัวกรอง หรือค้นด้วยคำที่สั้นลง</p></div>}
        </div>
        {pages > 1 && <nav className="pager" aria-label="หน้า">
          {page > 0 ? <Link href={url({ p: page - 1 })} aria-label="ก่อนหน้า">‹</Link> : <span aria-disabled="true">‹</span>}
          {Array.from({ length: pages }, (_, i) => i).slice(Math.max(0, page - 6), Math.max(0, page - 6) + 13).map((i) => <Link key={i} href={url({ p: i })} aria-current={i === page ? "true" : undefined}>{i + 1}</Link>)}
          {page + 1 < pages ? <Link href={url({ p: page + 1 })} aria-label="ถัดไป">›</Link> : <span aria-disabled="true">›</span>}
        </nav>}
      </section>
    </div>
  );
}
