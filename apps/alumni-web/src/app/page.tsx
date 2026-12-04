import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { getCtx, requireMember } from "@/server/context";
import { Avatar } from "@/components/avatar";
import { avatarOf } from "@/server/members";
import { myNews } from "@/server/broadcast";
import { campaigns, thDate } from "@/server/donation";
import { Hero } from "@/components/hero";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const pre = await getCtx();
  const w = allTerms(pre.cfg);
  if (!pre.auth) {
    return (
      <div className="split">
        <Hero alumni={w.alumni} cohort={w.cohort} label={pre.cfg.brand.short} />
        <section className="r"><div className="stack">
          {sp.deleted && <p className="ok" role="status">ลบบัญชีเรียบร้อยแล้ว</p>}
          <div><span className="eyebrow">{pre.cfg.brand.short}</span><h1>{pre.cfg.name.th}</h1>
            <p className="muted">ทำเนียบ{w.alumni}สำหรับ{w.member}ที่ยืนยันตัวตนแล้ว ค้นหาเพื่อนร่วม{w.cohort} ติดต่อกัน และรับข่าวสารจากสมาคม</p></div>
          <Link className="btn pri gbtn" href="/login">เข้าสู่ระบบด้วย Google</Link>
          <p className="sm muted">คนที่ไม่ได้เข้าสู่ระบบไม่เห็นข้อมูลสมาชิกใด ๆ</p>
        </div></section>
      </div>
    );
  }
  const c = await requireMember("/");
  const me = c.member.id;
  const [mine, total, pending, news, done, fresh, cps] = await withTenant(c.tid, async (tx) => Promise.all([
    c.gen ? tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null, extra: { path: ["gen"], equals: c.gen } } }) : 0,
    tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null } }),
    c.owner ? tx.signupRequest.count({ where: { tenantId: c.tid, decision: null } })
      : c.leads.length ? tx.signupRequest.count({ where: { tenantId: c.tid, decision: null, unitId: { in: c.leads.map((g) => `${c.tid}-g${g}`) } } }) : 0,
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
  ]));
  const name = `${c.member.firstName} ${c.member.lastName}`;
  const todo = [
    { t: "รูปโปรไฟล์", ok: !!avatarOf(c.member), href: "/profile/edit?photo=1" },
    { t: "ประวัติการศึกษา", ok: done[0] > 0, href: "/profile/edit" },
    { t: "ประวัติการทำงาน", ok: done[1] > 0 || !!c.member.headline, href: "/profile/edit" },
    ...(c.cfg.features.businessProfile ? [{ t: "ข้อมูลธุรกิจ", ok: done[2] > 0, href: "/business/mine" }] : []),
    { t: "ช่องทางติดต่อ", ok: done[3] > 0, href: "/profile/edit" },
  ];
  const pers = (x: string | null) => String(x || "").replaceAll("{ชื่อ}", c.member.firstName).replaceAll("{รุ่น}", String(c.gen ?? ""));
  const pct = Math.round((todo.filter((x) => x.ok).length / todo.length) * 100);
  const next = todo.find((x) => !x.ok);
  return (
    <div className="home">
      {sp.welcome && <p className="ok" role="status">ยินดีต้อนรับ สมัครสำเร็จแล้ว</p>}
      <aside className="stack">
        <div className="card flush mini">
          <div className="cover" />
          <Avatar name={name} src={avatarOf(c.member)} size={68} />
          <div className="who"><b>{name}</b><p className="sm muted">{c.member.headline || "ยังไม่ได้ใส่ตำแหน่งงาน"}</p>
            {c.gen && <span className="pill good">{w.cohort} {c.gen}</span>}</div>
        </div>
        <div className="inkcard">
          <p className="sm">โปรไฟล์ครบแล้ว</p>
          <b className="big">{pct}%</b>
          <div className="meter"><i style={{ width: `${pct}%` }} /></div>
          <ul className="todo">{todo.map((x) => <li key={x.t}><span className={x.ok ? "ck on" : "ck"} aria-hidden="true">{x.ok ? "✓" : ""}</span>{x.t}<span className="sr">{x.ok ? " (ครบแล้ว)" : " (ยังไม่ครบ)"}</span></li>)}</ul>
          {next ? <Link className="btn pri sm wfull" href={next.href}>เติมข้อมูลที่ขาด</Link> : <Link className="btn sm wfull" href="/profile/edit">แก้ไขโปรไฟล์</Link>}
        </div>
      </aside>
      <div className="stack">
        <div className="card stack">
          <div><span className="eyebrow">HOME</span><h1>สวัสดี <em>{c.member.nickname || c.member.firstName}</em></h1>
            <p className="muted">วันนี้อยากหาใคร พิมพ์ชื่อ บริษัท หรือความเชี่ยวชาญ</p></div>
          <form action="/directory" className="sbox" role="search">
            <input name="q" placeholder="เช่น วิศวกร ปตท. หรือ การตลาดดิจิทัล" aria-label={`ค้นหา${w.member}`} />
            <button className="btn pri sm">ค้นหา</button>
          </form>
          <div className="row">
            {c.gen && <Link className="chip" href={`/directory?gen=${c.gen}`}>{w.cohort}เดียวกัน</Link>}
            {c.cfg.features.businessProfile && <Link className="chip" href="/business">{w.business}</Link>}
            {c.cfg.features.orgChart && <Link className="chip" href="/org">แผนผัง{w.cohort}</Link>}
          </div>
        </div>
        {news.length > 0 && <section className="card stack"><div className="row between"><h2>ข่าวจาก<em>สมาคม</em></h2><span className="pill">{news.length} ข้อความ</span></div>
          {news.map((n) => <article key={n.id} className="stack-sm news"><b>{pers(n.subject)}</b><p className="pre sm muted">{pers(n.body)}</p>
            {n.buttonLabel && n.buttonUrl && /^https:\/\//.test(n.buttonUrl) && <a className="btn pri sm" style={{ width: "max-content" }} href={n.buttonUrl} target="_blank" rel="noopener noreferrer">{n.buttonLabel}</a>}</article>)}
        </section>}
        {cps.length > 0 && <section className="card stack"><div><h2>ร่วม<em>สนับสนุน</em>สมาคม</h2><p className="sm muted">ใบเสร็จส่งเข้าอีเมล ใช้ลดหย่อนภาษีได้ผ่าน e-Donation</p></div>
          {cps.map((x, i) => { const p = Math.min(100, Math.round((x.got / x.goal) * 100)); return (
            <div key={x.id} className="cpm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={"/img/cover-2.jpg"} alt="" />
              <div className="stack-sm"><b>{x.name}</b><div className="meter"><i style={{ width: `${p}%`, background: "var(--green-ink)" }} /></div>
                <p className="sm muted">{x.got.toLocaleString("th-TH")} จาก {x.goal.toLocaleString("th-TH")} บาท · ปิด {thDate(x.endsAt)}</p>
                <Link className="btn pri sm" style={{ width: "max-content" }} href="/donate">ร่วมบริจาค</Link></div>
            </div>); })}
        </section>}
        {fresh.length > 0 && <section className="card stack">
          <div className="row between"><div><h2>เพื่อน{w.cohort} {c.gen} ที่เพิ่งเข้าร่วม</h2><p className="sm muted">ทักทายหรือดูว่าตอนนี้ทำอะไรอยู่</p></div>
            <Link className="btn sm" href={`/directory?gen=${c.gen}`}>ดูทั้งหมด</Link></div>
          <ul className="pgrid list-plain">{fresh.map((f) => { const n = `${f.firstName} ${f.lastName}`; return (
            <li key={f.id} className="pc"><div className="cover" /><Avatar name={n} src={avatarOf(f)} size={64} />
              <div className="body"><span className="nm">{n}</span><span className="hd">{f.headline || ""}</span><Link className="btn sm" href={`/m/${f.id}`}>ดูโปรไฟล์</Link></div></li>); })}</ul>
        </section>}
      </div>
      <aside className="stack">
        <div className="card stack-sm">
          <h2>{c.gen ? `${w.cohort} ${c.gen}` : w.members}</h2>
          <p className="sm muted">{(c.gen ? mine : total).toLocaleString("th-TH")} คนในระบบ · ทั้งหมด {total.toLocaleString("th-TH")} คน</p>
          {c.cfg.features.orgChart && <Link className="btn sm wfull" href={c.gen ? `/org/${c.gen}` : "/org"}>ดูแผนผัง{w.cohort}</Link>}
        </div>
        {(c.owner || c.leads.length > 0) && <Link className="card stat" href="/admin/approvals"><b>{pending}</b><span>คำขอรออนุมัติ</span></Link>}
        <div className="card stack-sm">
          <h2>ความเป็นส่วนตัวของคุณ</h2>
          <p className="sm muted">คุณเลือกได้ว่าใครเห็นเบอร์โทร อีเมล และช่องทางติดต่อแต่ละอย่าง</p>
          <Link className="btn sm wfull" href="/settings/privacy">ปรับการเปิดเผยข้อมูล</Link>
        </div>
      </aside>
    </div>
  );
}
