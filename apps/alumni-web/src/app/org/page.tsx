import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { cohorts } from "@/server/org";
import { searchMembers } from "@/server/members";
import { hasRooms, roomOf } from "@/server/shell";
import { Avatar } from "@/components/avatar";
import { Ic } from "@/components/icons";

export const metadata: Metadata = { title: "แผนผังรุ่น" };
export const dynamic = "force-dynamic";

export default async function Org({ searchParams }: { searchParams: Promise<{ v?: string; gen?: string; room?: string }> }) {
  const sp = await searchParams;
  const c = await requireMember("/org");
  if (!c.cfg.features.orgChart) notFound();
  const w = allTerms(c.cfg), rooms = hasRooms(c.cfg), list = sp.v === "list";
  const all = await withTenant(c.tid, (tx) => cohorts(tx, c.tid));
  const gens = all.filter((g) => g.count > 0 || g.gen === c.gen);
  const sel = Number(sp.gen) || c.gen || gens[0]?.gen || 0, room = rooms ? Number(sp.room) || 0 : 0;
  const [people, roomRows] = await withTenant(c.tid, (tx) => Promise.all([
    sel ? searchMembers(tx, c.tid, { q: "", gen: sel, room: room || null }, 0, undefined, 60) : Promise.resolve({ items: [], total: 0 }),
    rooms && sel ? tx.member.findMany({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null, extra: { path: ["gen"], equals: sel } }, select: { extra: true } }) : Promise.resolve([]),
  ]));
  const roomCount = new Map<number, number>();
  for (const r of roomRows) { const k = roomOf(r.extra); if (k) roomCount.set(k, (roomCount.get(k) || 0) + 1); }
  const roomList = [...roomCount.keys()].sort((a, b) => a - b);
  const total = gens.reduce((n, g) => n + g.count, 0);
  const q = (o: { gen?: number; room?: number; v?: string }) => "/org?" + new URLSearchParams(Object.entries({ v: o.v ?? (list ? "list" : ""), gen: String(o.gen ?? sel), room: o.room ? String(o.room) : "" }).filter(([, x]) => x) as [string, string][]);
  const title = `${w.cohort} ${sel}${rooms ? (room ? ` ${w.room} ${room}` : ` ทุก${w.room}`) : ""}`;
  const admin = c.owner || c.leads.includes(sel);
  const toggle = (
    <div className="row" role="group" aria-label="มุมมอง">
      <Link className="chip" aria-pressed={!list} href={q({ v: "" })}><Ic n="tree" size={16} />แผนผัง</Link>
      <Link className="chip" aria-pressed={list} href={q({ v: "list" })}><Ic n="grid" size={16} />รายการ</Link>
    </div>
  );
  const roomBtn = (r: number, cls: string) => (
    <Link key={r} className={cls} aria-pressed={room === r} href={q({ room: room === r ? 0 : r })}><span className="sm muted">{w.room} {r}</span>{cls === "room" ? <b>{roomCount.get(r)}</b> : <span className="n">{roomCount.get(r)}</span>}<span className="sm muted">คน</span></Link>
  );
  const head = (
    <div className="row between"><h2>{title}</h2><span className="row"><span className="pill p-n">{people.total} คน</span>{admin && <Link className="btn sm" href={`/org/${sel}`}>จัดการ{w.cohort}นี้</Link>}</span></div>
  );
  if (!list) return (
    <div className="stackv">
      <div className="row between"><div><span className="eyebrow leaf">ORG CHART</span><h1>แผนผัง<em>{w.cohort}</em></h1>
        <p className="muted" style={{ marginTop: 4 }}>{rooms ? `กด${w.cohort}เพื่อแตกเป็น${w.room} กด${w.room}เพื่อดูรายชื่อ` : `กด${w.cohort}เพื่อดูรายชื่อ · ${w.cohortLead}ดูแลการอนุมัติและข่าวของ${w.cohort}ตัวเอง`}</p></div>{toggle}</div>
      <div className="card"><div className="oc"><div className="oc-in">
        <div className="node root"><span className="sm">{c.cfg.name.th}</span><b>{total.toLocaleString("th-TH")} คน</b><span className="sm">{gens.length} {w.cohort}</span></div><div className="down" />
        <div className="lvl">{[...gens].sort((a, b) => a.gen - b.gen).map((g) => { const o = g.gen === sel; const l = g.leaders[0]; return (
          <div key={g.gen} className="br">
            <Link className={"node" + (g.gen === c.gen ? " me" : "")} aria-pressed={o} href={q({ gen: g.gen })}>
              <span className="sm muted">{g.gen === c.gen ? `${w.cohort}ของคุณ` : w.cohort}</span><span className="b">{w.cohort} {g.gen}</span><span className="n">{g.count}</span>
              <span className="lead">{l ? <><Avatar name={l.name} src={l.avatar} size={22} />{w.cohortLead} {l.name.split(" ")[0]}</> : null}</span></Link>
            {o && rooms && roomList.length > 0 && <><div className="down" /><div className="lvl">{roomList.map((r) => <div key={r} className="br">{roomBtn(r, "node rm")}</div>)}</div></>}
          </div>); })}</div>
      </div></div></div>
      {sel > 0 && <section className="card">{head}
        <div className="mgrid">{people.items.slice(0, 24).map((p) => <Link key={p.id} href={`/m/${p.id}`}><Avatar name={p.name} src={p.avatar} size={40} />
          <span><span className="b sm">{p.name}</span><br /><span className="sm muted">{[p.headline, rooms && p.room ? `${w.room} ${p.room}` : ""].filter(Boolean).join(" · ")}</span></span></Link>)}
          {!people.items.length && <p className="empty">ยังไม่มี{w.member}ใน{w.cohort}นี้</p>}</div></section>}
    </div>
  );
  return (
    <div className="stackv">
      <div className="row between"><div><span className="eyebrow leaf">GROUPS</span><h1>{w.cohort}{rooms ? <>และ<em>{w.room}</em></> : <em>ทั้งหมด</em>}</h1>
        <p className="muted" style={{ marginTop: 4 }}>โครงสร้าง{w.member}ทั้งหมด เลือก{w.cohort}{rooms ? `แล้วกด${w.room}` : ""}เพื่อดูรายชื่อ</p></div>{toggle}</div>
      <div className="gf gl"><div className="stackv">{[...gens].sort((a, b) => b.gen - a.gen).map((g) => { const o = g.gen === sel; return (
        <div key={g.gen} className="cls">
          <Link href={o ? q({ gen: 0 }).replace(/gen=0&?/, "") : q({ gen: g.gen })} aria-expanded={o} className="clsb"><span>{w.cohort} {g.gen} {g.leaders[0] && <span className="sm muted" style={{ fontWeight: 400 }}>· {w.cohortLead} {g.leaders[0].name.split(" ")[0]}</span>}</span>
            <span className="row"><span className={"pill " + (g.gen === c.gen ? "p-ok" : "p-n")}>{g.count} คน</span>{o ? "−" : "+"}</span></Link>
          {o && <>{rooms && roomList.length > 0 && <div className="rooms">{roomList.map((r) => roomBtn(r, "room"))}</div>}
            <div className="mlist m-only"><p className="sm muted">{rooms ? (room ? `${w.room} ${room}` : `ทุก${w.room}`) + " · " : ""}{people.total} คน</p>
              {people.items.slice(0, 30).map((p) => <Link key={p.id} href={`/m/${p.id}`} className="mrow"><Avatar name={p.name} src={p.avatar} size={44} /><span><b className="sm">{p.name}</b><br /><span className="sm muted">{p.headline}</span></span></Link>)}</div></>}
        </div>); })}</div>
        <section className="card sticky d-only">{head}
          <div className="ct" style={{ marginTop: 12, maxHeight: 520, overflow: "auto" }}>{people.items.map((p) => <Link key={p.id} href={`/m/${p.id}`} className="row" style={{ textDecoration: "none", flexWrap: "nowrap", padding: "4px 0" }}>
            <Avatar name={p.name} src={p.avatar} size={40} /><span style={{ flex: 1 }}><span className="b sm">{p.name}</span><br /><span className="sm muted">{p.headline}</span></span>{rooms && p.room && <span className="sm muted">{w.room} {p.room}</span>}</Link>)}
            {!people.items.length && <p className="empty">ยังไม่มี{w.member}ใน{w.cohort}นี้</p>}</div></section></div>
    </div>
  );
}
