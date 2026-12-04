import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { getCtx, requireMember } from "@/server/context";
import { Avatar } from "@/components/avatar";
import { Ic } from "@/components/icons";
import { avatarOf } from "@/server/members";
import { myNews } from "@/server/broadcast";
import { campaigns, thDate } from "@/server/donation";
import { listBusinesses } from "@/server/business";
import { activeCount, hasRooms, roomOf, unitLabel } from "@/server/shell";
import { VIS_LABEL, asVis } from "@/server/rules";
import { Hero } from "@/components/hero";
import { BizCardView } from "@/components/biz-card";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const pre = await getCtx();
  const w = allTerms(pre.cfg);
  if (!pre.auth) {
    const count = await withTenant(pre.tid, (tx) => activeCount(tx, pre.tid)).catch(() => 0);
    return (
      <div className="auth">
        <Hero brand={pre.cfg.brand.short} alumni={w.alumni} cohort={w.cohort} rooms={hasRooms(pre.cfg)} count={count} />
        <section className="frm">
          {sp.deleted && <p className="ok" role="status">ลบบัญชีเรียบร้อยแล้ว</p>}
          <div><h1>{pre.cfg.name.th}</h1><p className="muted" style={{ marginTop: 6 }}>ทำเนียบ{w.alumni}สำหรับ{w.member}ที่ยืนยันตัวตนแล้ว ค้นหาเพื่อนร่วม{w.cohort} ติดต่อกัน และรับข่าวสารจากสมาคม</p></div>
          <Link className="btn gbtn" href="/login">เข้าสู่ระบบด้วย Google</Link>
          <p className="gnote">คนที่ไม่ได้เข้าสู่ระบบไม่เห็นข้อมูลสมาชิกใด ๆ</p>
        </section>
      </div>
    );
  }
  const c = await requireMember("/");
  const me = c.member.id, room = roomOf(c.member.extra), rooms = hasRooms(c.cfg);
  const viewer = { roles: c.roles, gen: c.gen, memberId: me };
  const [news, done, fresh, cps, biz, cohortRows, contacts, exps] = await withTenant(c.tid, async (tx) => Promise.all([
    myNews(tx, c.tid, me),
    Promise.all([
      tx.education.count({ where: { tenantId: c.tid, memberId: me } }),
      tx.job.count({ where: { tenantId: c.tid, memberId: me } }),
      tx.business.count({ where: { tenantId: c.tid, memberId: me } }),
      tx.contact.count({ where: { tenantId: c.tid, memberId: me } }),
    ]),
    c.gen ? tx.member.findMany({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null, listed: true, id: { not: me }, extra: { path: ["gen"], equals: c.gen } },
      select: { id: true, firstName: true, lastName: true, headline: true, extra: true, avatarKey: true }, orderBy: { createdAt: "desc" }, take: 6 }) : [],
    c.cfg.features.donation ? campaigns(tx, c.tid).then((l) => l.filter((x) => x.open).slice(0, 2)) : [],
    c.cfg.features.businessProfile ? listBusinesses(tx, c.tid, viewer, "", "").then((r) => r.items.slice(0, 6)) : [],
    tx.member.findMany({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null }, select: { extra: true } }),
    tx.contact.findMany({ where: { tenantId: c.tid, memberId: me }, select: { kind: true, visibility: true } }),
    tx.memberExpertise.findMany({ where: { tenantId: c.tid }, select: { expertise: { select: { label: true } } }, take: 400 }),
  ]));
  const name = `${c.member.firstName} ${c.member.lastName}`;
  const privacySet = Object.keys((c.member.visibility as object) || {}).length > 0;
  const todo: [string, boolean][] = [
    ["รูปโปรไฟล์", !!avatarOf(c.member)],
    [`ประวัติการศึกษา${rooms ? ` ${w.cohort}และ${w.room}` : ""}`, done[0] > 0],
    ["ประวัติการทำงาน", done[1] > 0],
    ...(c.cfg.features.businessProfile ? [["ข้อมูลธุรกิจ", done[2] > 0] as [string, boolean]] : []),
    ["ช่องทางติดต่อ", done[3] > 0],
    ["ตั้งค่าความเป็นส่วนตัว", privacySet],
  ];
  const pct = Math.round((todo.filter((x) => x[1]).length / todo.length) * 100);
  const pers = (x: string | null) => String(x || "").replaceAll("{ชื่อ}", c.member.firstName).replaceAll("{รุ่น}", String(c.gen ?? ""));
  const mine = cohortRows.filter((m) => Number((m.extra as Record<string, unknown>)?.gen) === c.gen);
  // Right rail: rooms in my cohort, or (no rooms) the cohorts around mine.
  const bars: { k: string; n: number; me: boolean }[] = rooms
    ? [...new Set(mine.map((m) => roomOf(m.extra)).filter((r): r is number => !!r))].sort((a, b) => a - b).map((r) => ({ k: `${w.room} ${r}`, n: mine.filter((m) => roomOf(m.extra) === r).length, me: r === room }))
    : c.gen ? [-2, -1, 0, 1, 2].map((d) => c.gen! + d).filter((g) => g > 0).map((g) => ({ k: `${w.cohort} ${g}`, n: cohortRows.filter((m) => Number((m.extra as Record<string, unknown>)?.gen) === g).length, me: g === c.gen })) : [];
  const mx = Math.max(1, ...bars.map((b) => b.n));
  const topExp = Object.entries(exps.reduce<Record<string, number>>((a, e) => ({ ...a, [e.expertise.label]: (a[e.expertise.label] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
  const vis = (k: string) => { const ct = contacts.find((x) => x.kind === k); return ct ? asVis(ct.visibility) : null; };
  return (
    <div className="g3">
      <aside className="left stackv sticky">
        <div className="card flush mini"><div className="cover" /><Avatar name={name} src={avatarOf(c.member)} size={68} />
          <div className="who"><Link href={`/m/${me}`} className="b" style={{ textDecoration: "none" }}>{name}</Link><p className="sm muted">{c.member.headline || "ยังไม่ได้ใส่ตำแหน่งงาน"}</p>
            {c.gen && <p className="sm" style={{ marginTop: 6 }}><span className="pill p-ok">{unitLabel(c.cfg, c.gen, room)}</span></p>}</div></div>
        <div className="inkcard"><p className="sm muted">โปรไฟล์ครบแล้ว</p><div className="row" style={{ alignItems: "flex-end", gap: 6, margin: "4px 0 10px" }}><span className="big">{pct}%</span></div>
          <div className="meter"><i style={{ width: `${pct}%` }} /></div>
          <ul className="todo">{todo.map(([t, ok]) => <li key={t}><span className={ok ? "ck on" : "ck"}>{ok && <Ic n="check" size={12} />}</span>{t}<span className="sr">{ok ? " (ครบแล้ว)" : " (ยังไม่ครบ)"}</span></li>)}</ul>
          <Link className="btn pri sm" href="/profile/edit" style={{ marginTop: 14, width: "100%" }}>เติมข้อมูลที่ขาด</Link></div>
      </aside>
      <section className="stackv">
        {sp.welcome && <p className="ok" role="status">ยินดีต้อนรับ สมัครสำเร็จแล้ว</p>}
        <div className="card hero"><span className="eyebrow">HOME</span><h1>สวัสดี <em>{c.member.nickname || c.member.firstName}</em></h1><p className="muted">วันนี้อยากหาใคร พิมพ์ชื่อ บริษัท หรือความเชี่ยวชาญ</p>
          <form className="sbox" action="/directory" role="search"><Ic n="users" /><input name="q" placeholder="เช่น วิศวกร ปตท. หรือ การตลาดดิจิทัล" aria-label={`ค้นหา${w.member}`} /><button className="btn pri">ค้นหา</button></form>
          <div className="row chips">
            {c.gen && <Link className="chip" href={`/directory?gen=${c.gen}`}>{w.cohort}เดียวกัน</Link>}
            {rooms && c.gen && room && <Link className="chip" href={`/directory?gen=${c.gen}&room=${room}`}>{w.room}เดียวกัน</Link>}
            {topExp.map((e) => <Link key={e} className="chip" href={`/directory?exp=${encodeURIComponent(e)}`}>{e}</Link>)}
            {c.cfg.features.businessProfile && <Link className="chip" href="/business">{w.business}{w.alumni}</Link>}
          </div></div>
        {news.length > 0 && <div className="card"><div className="row between" style={{ marginBottom: 6 }}><h2>ข่าวจาก<em>สมาคม</em></h2><span className="pill p-n">{news.length} ข้อความ</span></div>
          {news.map((n) => <div key={n.id} className="news"><b>{pers(n.subject)}</b><p className="sm pre">{pers(n.body)}</p>
            {n.buttonLabel && n.buttonUrl && /^https:\/\//.test(n.buttonUrl) && <a className="btn sm pri" style={{ marginTop: 8 }} href={n.buttonUrl} target="_blank" rel="noopener noreferrer">{n.buttonLabel}</a>}</div>)}</div>}
        {cps.length > 0 && <div className="card"><div className="row between" style={{ marginBottom: 12 }}><div><h2>ร่วม<em>สนับสนุน</em>สมาคม</h2><p className="sm muted">ใบเสร็จส่งเข้าอีเมล ใช้ลดหย่อนภาษีได้ผ่าน e-Donation</p></div></div>
          <div className="stackv">{cps.map((x) => { const p = Math.min(100, Math.round((x.got / x.goal) * 100)); return (
            /* eslint-disable-next-line @next/next/no-img-element */
            <div key={x.id} className="cpm"><img src={x.cover} alt="" /><div><b>{x.name}</b><div className="meter" style={{ margin: "8px 0 4px", height: 8 }}><i style={{ width: `${p}%`, background: "var(--green-ink)" }} /></div>
              <p className="sm muted">{x.got.toLocaleString("th-TH")} จาก {x.goal.toLocaleString("th-TH")} บาท · ปิด {thDate(x.endsAt)}</p>
              <Link className="btn pri sm" href={`/donate?c=${x.id}`} style={{ marginTop: 8 }}>{x.kind === "sponsor" ? "ดูแพ็กเกจสปอนเซอร์" : "ร่วมบริจาค"}</Link></div></div>); })}</div></div>}
        {fresh.length > 0 && <div className="card"><div className="row between" style={{ marginBottom: 12 }}><div><h2>เพื่อน{w.cohort} {c.gen} ที่เพิ่งเข้าร่วม</h2><p className="sm muted">ทักทายหรือดูว่าตอนนี้ทำอะไรอยู่</p></div><Link className="btn sm" href={`/directory?gen=${c.gen}`}>ดูทั้งหมด</Link></div>
          <div className="pgrid hs-m">{fresh.map((f, i) => { const n = `${f.firstName} ${f.lastName}`; return (
            <article key={f.id} className="pc"><div className={`cover k${(i % 3) + 1}`} /><Avatar name={n} src={avatarOf(f)} size={64} />
              <div className="body"><Link href={`/m/${f.id}`} className="nm" style={{ textDecoration: "none" }}>{n}</Link><p className="hd">{f.headline || ""}</p>
                <p className="sm muted">{unitLabel(c.cfg, c.gen, roomOf(f.extra))}</p><Link className="btn sm" href={`/m/${f.id}`}>ดูโปรไฟล์</Link></div></article>); })}</div></div>}
        {biz.length > 0 && <div className="card"><div className="row between" style={{ marginBottom: 12 }}><div><h2>{w.business}ของ{w.alumni}</h2><p className="sm muted">อุดหนุนกันเองก่อน</p></div><Link className="btn sm" href="/business">ดูทั้งหมด</Link></div>
          <div className="hscroll">{biz.map((b) => <BizCardView key={b.id} b={b} unit={unitLabel(c.cfg, b.owner.gen, b.owner.room)} />)}</div></div>}
      </section>
      <aside className="right stackv sticky">
        {c.gen && <div className="card"><h2>{w.cohort} {c.gen}</h2><p className="sm muted" style={{ marginBottom: 12 }}>{mine.length.toLocaleString("th-TH")} คนในระบบ{rooms ? ` แยกตาม${w.room}` : ""}</p>
          <div className="bars">{bars.map((b) => <div key={b.k} className="bar"><span>{b.k}</span><span className="tr"><i className={b.me ? "me" : ""} style={{ width: `${(b.n / mx) * 100}%` }} /></span><b>{b.n}</b></div>)}</div>
          {c.cfg.features.orgChart && <Link className="btn sm" style={{ marginTop: 14, width: "100%" }} href={`/org?gen=${c.gen}`}>ดูแผนผัง{w.cohort}</Link>}</div>}
        <div className="card"><h3>ความเป็นส่วนตัวของคุณ</h3><div className="ct" style={{ marginTop: 10 }}>
          {([["phone", "เบอร์โทร"], ["email", "อีเมล"], ["line", "LINE"]] as const).map(([k, l]) => { const v = vis(k); return (
            <div key={k} className="row between sm"><span>{l}</span><span className="vis"><Ic n={!v || v === "HIDDEN" ? "lock" : "globe"} />{v ? VIS_LABEL[v] : "ยังไม่ได้ใส่"}</span></div>); })}</div>
          <Link className="btn sm" href="/settings/privacy" style={{ marginTop: 12, width: "100%" }}>ปรับการเปิดเผยข้อมูล</Link></div>
      </aside>
    </div>
  );
}
