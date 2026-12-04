import { allTerms } from "@/config/terms";
import { getCtx } from "@/server/context";
import { AdminMenu } from "./menu";

// Persistent left menu for every admin page. Pages still check access themselves.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const c = await getCtx();
  if (!c.member || (!c.owner && !c.leads.length)) return <>{children}</>;
  const w = allTerms(c.cfg), f = c.cfg.features;
  const items = [
    { href: "/admin", label: "ภาพรวม", show: true },
    { href: "/admin/approvals", label: "อนุมัติสมาชิก", show: true },
    { href: "/admin/members", label: `${w.member}ทั้งหมด`, show: c.owner },
    { href: "/org", label: `แผนผัง${w.cohort}`, show: f.orgChart },
    { href: "/admin/broadcast", label: "บรอดแคสต์", show: f.broadcast },
    { href: "/admin/donations", label: `${w.donate}และใบเสร็จ`, show: c.owner && f.donation },
    { href: "/admin/io", label: "นำเข้าและส่งออก", show: c.owner && (f.excelImport || f.excelExport) },
  ].filter((x) => x.show).map(({ href, label }) => ({ href, label }));
  return (
    <div className="gf ga">
      <aside className="card side" aria-label="เมนูผู้ดูแล">
        <span className="eyebrow">{c.owner ? "ผู้ดูแลสูงสุด" : `${w.cohortLead} ${w.cohort} ${c.leads.join(", ")}`}</span>
        <AdminMenu items={items} />
      </aside>
      <div className="stack">{children}</div>
    </div>
  );
}
