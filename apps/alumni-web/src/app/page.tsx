import Link from "next/link";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { getCtx, requireMember } from "@/server/context";
import { Avatar } from "@/components/avatar";
import { avatarOf } from "@/server/members";
import { myNews } from "@/server/broadcast";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const pre = await getCtx();
  const w = allTerms(pre.cfg);
  if (!pre.auth) {
    return (
      <div className="hero stack">
        {sp.deleted && <p className="ok" role="status">ลบบัญชีเรียบร้อยแล้ว</p>}
        <span className="eyebrow">{pre.cfg.brand.short}</span>
        <h1>{pre.cfg.name.th}</h1>
        <p className="muted">ทำเนียบ{w.alumni}สำหรับ{w.member}ที่ยืนยันตัวตนแล้ว ค้นหาเพื่อนร่วม{w.cohort} ติดต่อกัน และรับข่าวสารจากสมาคม</p>
        <div className="row"><Link className="btn pri" href="/login">เข้าสู่ระบบด้วย Google</Link></div>
        <p className="sm muted">คนที่ไม่ได้เข้าสู่ระบบไม่เห็นข้อมูลสมาชิกใด ๆ</p>
      </div>
    );
  }
  const c = await requireMember("/");
  const [mine, total, pending, news] = await withTenant(c.tid, async (tx) => Promise.all([
    c.gen ? tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null, extra: { path: ["gen"], equals: c.gen } } }) : 0,
    tx.member.count({ where: { tenantId: c.tid, status: "ACTIVE", deletedAt: null } }),
    c.owner ? tx.signupRequest.count({ where: { tenantId: c.tid, decision: null } })
      : c.leads.length ? tx.signupRequest.count({ where: { tenantId: c.tid, decision: null, unitId: { in: c.leads.map((g) => `${c.tid}-g${g}`) } } }) : 0,
    myNews(tx, c.tid, c.member.id),
  ]));
  const name = `${c.member.firstName} ${c.member.lastName}`;
  return (
    <div className="stack">
      {sp.welcome && <p className="ok" role="status">ยินดีต้อนรับ สมัครสำเร็จแล้ว</p>}
      <div className="me card">
        <Avatar name={name} src={avatarOf(c.member)} size={64} />
        <div><span className="eyebrow">{c.gen ? `${w.cohort} ${c.gen}` : w.member}</span><h1>สวัสดี {c.member.nickname || c.member.firstName}</h1>
          <p className="muted sm">{c.member.headline || "ยังไม่ได้ใส่ตำแหน่งงาน"}</p></div>
        <Link className="btn" href="/profile/edit">แก้ไขโปรไฟล์</Link>
      </div>
      <div className="stats">
        <Link className="card stat" href="/directory"><b>{total.toLocaleString("th-TH")}</b><span>{w.member}ทั้งหมด</span></Link>
        {c.gen && <Link className="card stat" href={`/directory?gen=${c.gen}`}><b>{mine.toLocaleString("th-TH")}</b><span>{w.cohort} {c.gen} ของคุณ</span></Link>}
        {(c.owner || c.leads.length > 0) && <Link className="card stat" href="/admin/approvals"><b>{pending}</b><span>คำขอรออนุมัติ</span></Link>}
      </div>
      {news.length > 0 && <section className="stack"><h2>ข่าวจากสมาคม</h2>
        {news.map((n) => <article key={n.id} className="card stack-sm news"><b>{n.subject}</b><p className="pre sm">{n.body}</p>
          {n.buttonLabel && n.buttonUrl && /^https:\/\//.test(n.buttonUrl) && <a className="btn sm" href={n.buttonUrl} target="_blank" rel="noopener noreferrer">{n.buttonLabel}</a>}</article>)}
      </section>}
    </div>
  );
}
