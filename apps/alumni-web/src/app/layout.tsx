import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { tenantOrNull } from "@/lib/tenant";
import { allTerms } from "@/config/terms";
import { getCtx } from "@/server/context";
import { NavLinks } from "@/components/nav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await tenantOrNull();
  if (!t) return { title: "ไม่พบระบบ", robots: { index: false } };
  return { title: { default: t.brand.short, template: `%s · ${t.brand.short}` }, robots: { index: false } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = await tenantOrNull();
  if (!t) return <html lang="th"><body><main>{children}</main></body></html>;
  const w = allTerms(t);
  const c = process.env.DATABASE_URL ? await getCtx().catch(() => null) : null;
  const member = !!(c?.member && c.user?.status === "ACTIVE" && c.termsOk);
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;600;700&family=Anuphan:wght@400;500;600&family=IBM+Plex+Mono:wght@500;700&display=swap" />
      </head>
      <body>
        <header className="top">
          <nav className="top-in" aria-label="เมนูหลัก">
            <Link href="/" className="brand"><span className="m" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#9bd137" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c3 2 9 2 12 0v-5" /></svg></span>{t.brand.short}</Link>
            {member && <NavLinks items={[
              { href: "/", label: "หน้าแรก", icon: "home" },
              { href: "/directory", label: w.members, icon: "users" },
              ...(t.features.orgChart ? [{ href: "/org", label: `แผนผัง${w.cohort}`, icon: "tree" }] : []),
              ...(t.features.businessProfile ? [{ href: "/business", label: w.business, icon: "biz" }] : []),
              ...(t.features.donation ? [{ href: "/donate", label: w.donate, icon: "heart", wide: true }] : []),
              ...(c!.owner || c!.leads.length > 0 ? [{ href: "/admin", label: "ผู้ดูแล", icon: "shield" }] : []),
              { href: "/settings/privacy", label: "ความเป็นส่วนตัว", icon: "lock", wide: true },
              { href: `/m/${c!.member!.id}`, label: "ฉัน", icon: "me" },
            ]} />}
            {member && <form action="/directory" className="tsearch" role="search"><input name="q" placeholder={`ค้นหา${w.member}`} aria-label={`ค้นหา${w.member}`} /></form>}
            {c?.auth
              ? <form action="/logout" method="post"><button className="btn ghost sm">ออกจากระบบ</button></form>
              : <Link href="/login" className="btn ink sm">เข้าสู่ระบบ</Link>}
          </nav>
        </header>
        <main>{children}</main>
        <footer className="foot"><Link href="/terms">เงื่อนไขการใช้งาน</Link> · <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></footer>
      </body>
    </html>
  );
}
