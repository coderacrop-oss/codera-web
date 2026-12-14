import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { MAX_IMG } from "@/server/business";

export const metadata: Metadata = { title: "ข้อมูลธุรกิจ" };
export const dynamic = "force-dynamic";

export default async function AdminBiz() {
  const c = await requireAdmin("/admin/biz");
  if (!c.owner) redirect("/admin");
  if (!c.cfg.features.businessProfile) notFound();
  const w = allTerms(c.cfg);
  const list = await withTenant(c.tid, (tx) => tx.business.findMany({ where: { tenantId: c.tid }, orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, name: true, category: true, member: { select: { id: true, firstName: true, lastName: true } }, _count: { select: { images: true } } } }));
  return (
    <>
      <h1>ข้อมูล{w.business}</h1>
      <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>{w.business}</th><th>ประเภท</th><th>เจ้าของ</th><th>รูป</th><th></th></tr></thead>
        <tbody>{list.map((b) => (
          <tr key={b.id}><td data-l={w.business}><b>{b.name}</b></td><td data-l="ประเภท">{b.category}</td><td data-l="เจ้าของ">{b.member.firstName} {b.member.lastName}</td><td data-l="รูป">{b._count.images}/{MAX_IMG}</td>
            <td><Link className="btn sm" href={`/m/${b.member.id}`}>ตรวจ</Link></td></tr>))}
          {!list.length && <tr><td colSpan={5} className="muted">ยังไม่มี{w.business}</td></tr>}</tbody></table></div></div>
    </>
  );
}
