import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { tenantOrNull } from "@/lib/tenant";
import { allTerms } from "@/config/terms";
import { getCtx } from "@/server/context";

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
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;600&family=Anuphan:wght@400;500;600&display=swap" />
      </head>
      <body style={t.brand.primary ? ({ "--pri": t.brand.primary } as React.CSSProperties) : undefined}>
        <nav className="top" aria-label="เมนูหลัก">
          <Link href="/" className="brand">{t.brand.short}</Link>
          {member && <>
            <Link href="/directory">{w.members}</Link>
            {t.features.businessProfile && <Link href="/business">{w.business}</Link>}
            {t.features.orgChart && <Link href="/org">แผนผัง{w.cohort}</Link>}
            {t.features.donation && <Link href="/donate">{w.donate}</Link>}
            <Link href={`/m/${c!.member!.id}`}>โปรไฟล์ของฉัน</Link>
            <Link href="/settings/privacy">ความเป็นส่วนตัว</Link>
            {(c!.owner || c!.leads.length > 0) && <Link href="/admin">ผู้ดูแล</Link>}
          </>}
          {c?.auth
            ? <form action="/logout" method="post"><button className="btn ghost sm">ออกจากระบบ</button></form>
            : <Link href="/login" className="btn pri sm">เข้าสู่ระบบ</Link>}
        </nav>
        <main>{children}</main>
        <footer className="foot"><Link href="/terms">เงื่อนไขการใช้งาน</Link> · <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></footer>
      </body>
    </html>
  );
}
