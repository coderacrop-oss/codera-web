import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { cohorts } from "@/server/org";
import { Avatar } from "@/components/avatar";

export const metadata: Metadata = { title: "แผนผังรุ่น" };
export const dynamic = "force-dynamic";

export default async function Org({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const list_ = (await searchParams).v === "list";
  const c = await requireMember("/org");
  if (!c.cfg.features.orgChart) notFound();
  const w = allTerms(c.cfg);
  const list = await withTenant(c.tid, (tx) => cohorts(tx, c.tid));
  const withPeople = list.filter((g) => g.count > 0 || g.gen === c.gen);
  const total = withPeople.reduce((n, g) => n + g.count, 0);
  const node = (g: (typeof withPeople)[number]) => (
    <Link href={`/org/${g.gen}`} className={"card gen" + (g.gen === c.gen ? " mine" : "")}>
      <span className="eyebrow">{w.cohort}</span><b className="gen-n">{g.gen}</b>
      <span className="muted sm">{g.count} คน{g.gen === c.gen ? ` · ${w.cohort}ของคุณ` : ""}</span>
      <span className="leads">{g.leaders.length ? g.leaders.map((l) => <span key={l.id} className="row sm"><Avatar name={l.name} src={l.avatar} size={24} />{l.name}</span>)
        : <span className="muted sm">ยังไม่มี{w.cohortLead}</span>}</span>
    </Link>
  );
  return (
    <div className="stack">
      <div className="row between"><div><span className="eyebrow">ORGANIZATION</span><h1>แผนผัง<em>{w.cohort}</em></h1>
        <p className="muted sm">{withPeople.length} {w.cohort}ที่มี{w.member} · {w.cohortLead}ดูแลการอนุมัติและข่าวของ{w.cohort}ตัวเอง</p></div>
        <nav className="seg" aria-label="มุมมอง"><Link href="/org" aria-current={!list_ ? "true" : undefined}>แผนผัง</Link><Link href="/org?v=list" aria-current={list_ ? "true" : undefined}>รายการ</Link></nav></div>
      {list_ ? <ul className="grid cards">{withPeople.map((g) => <li key={g.gen}>{node(g)}</li>)}</ul> : (
        <div className="tree">
          <div className="troot card"><span className="eyebrow">สมาคม</span><b>{c.cfg.name.th}</b><span className="muted sm">{total.toLocaleString("th-TH")} {w.member}</span></div>
          <ul className="tkids list-plain">{withPeople.map((g) => <li key={g.gen}>{node(g)}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
