import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { tenantOrNull } from "@/lib/tenant";
import { allTerms } from "@/config/terms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await tenantOrNull();
  if (!t) return { title: "ไม่พบระบบ", robots: { index: false } };
  return { title: { default: t.brand.short, template: `%s · ${t.brand.short}` }, robots: { index: false } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = await tenantOrNull();
  if (!t) return <html lang="th"><body><main>{children}</main></body></html>;
  const w = allTerms(t);
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;600&family=Anuphan:wght@400;500;600&display=swap" />
      </head>
      <body style={t.brand.primary ? ({ "--pri": t.brand.primary } as React.CSSProperties) : undefined}>
        <nav className="top">
          <b>{t.brand.short}</b>
          <Link href="/">หน้าแรก</Link>
          <Link href="/directory">{w.members}</Link>
          <Link href="/profile/edit">แก้ไขโปรไฟล์</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
