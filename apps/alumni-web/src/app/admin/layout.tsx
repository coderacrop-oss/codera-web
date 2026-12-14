import { allTerms } from "@/config/terms";
import { getCtx } from "@/server/context";
import { AdminMenu } from "./menu";

// The prototype's admin frame: a sticky menu card on the left, the page on the right.
// Pages still check access themselves.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const c = await getCtx();
  if (!c.member || (!c.owner && !c.leads.length)) return <>{children}</>;
  const w = allTerms(c.cfg), f = c.cfg.features;
  const items = (c.owner ? [
    { href: "/admin", label: "ภาพรวม", icon: "grid" },
    { href: "/admin/members", label: `จัดการ${w.member}`, icon: "users", also: "/admin/approvals" },
    { href: "/admin/groups", label: `${w.cohort}และกลุ่ม`, icon: "tree", also: "/org" },
    ...(f.businessProfile ? [{ href: "/admin/biz", label: `ข้อมูล${w.business}`, icon: "brief" }] : []),
    ...(f.broadcast ? [{ href: "/admin/broadcast", label: "บรอดแคสต์", icon: "mail" }] : []),
    ...(f.donation ? [{ href: "/admin/donations", label: `แคมเปญ${w.donate}`, icon: "heart" }] : []),
    ...(f.excelImport || f.excelExport ? [{ href: "/admin/io", label: "นำเข้า / ส่งออก Excel", icon: "up" }] : []),
    { href: "/admin/roles", label: "สิทธิ์ผู้ดูแล", icon: "key" },
    { href: "/admin/settings", label: "ตั้งค่าการส่ง", icon: "gear" },
  ] : [
    { href: "/admin", label: "ภาพรวม", icon: "grid" },
    { href: "/admin/approvals", label: `อนุมัติ${w.member}`, icon: "users" },
    ...(f.orgChart ? [{ href: "/admin/groups", label: `${w.cohort}และกลุ่ม`, icon: "tree" }] : []),
    ...(f.broadcast ? [{ href: "/admin/broadcast", label: "บรอดแคสต์", icon: "mail" }] : []),
  ]);
  return (
    <div className="gf ga">
      <aside className="card sticky" style={{ padding: 10 }} aria-label="เมนูผู้ดูแล">
        <span className="eyebrow" style={{ padding: "6px 12px 0" }}>{c.owner ? "ADMIN DASHBOARD" : `${w.cohortLead} ${w.cohort} ${c.leads.join(", ")}`}</span>
        <AdminMenu items={items} />
      </aside>
      <section className="stackv">{children}</section>
    </div>
  );
}
