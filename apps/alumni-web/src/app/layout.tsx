import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import "./proto.css";
import "./app.css";
import { tenantOrNull } from "@/lib/tenant";
import { allTerms } from "@/config/terms";
import { getCtx } from "@/server/context";
import { NavLinks, TabBar, type NavItem } from "@/components/nav";
import { Ic, Logo } from "@/components/icons";
import { avatarOf } from "@/server/members";
import { headers } from "next/headers";

const Fonts = () => <>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;600;700&family=Anuphan:wght@400;500;600&family=IBM+Plex+Mono:wght@500;700&display=swap" />
</>;

export async function generateMetadata(): Promise<Metadata> {
  if (((await headers()).get("x-path") || "").startsWith("/console")) return { title: { default: "Platform Console", template: "%s · Platform Console" }, robots: { index: false } };
  const t = await tenantOrNull();
  if (!t) return { title: "Alumni Community", robots: { index: false } };
  return { title: { default: t.brand.short, template: `%s · ${t.brand.short}` }, robots: { index: false } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const console_ = ((await headers()).get("x-path") || "").startsWith("/console");
  const t = console_ ? null : await tenantOrNull();
  if (!t) return <html lang="th"><head><Fonts /></head><body><main>{children}</main><footer className="foot"><Link href="/terms">เงื่อนไขการใช้งาน</Link> · <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></footer></body></html>;
  const w = allTerms(t);
  const c = process.env.DATABASE_URL ? await getCtx().catch(() => null) : null;
  const member = !!(c?.member && c.user?.status === "ACTIVE" && c.termsOk);
  const nav: NavItem[] | null = member ? [
    { href: "/", label: "หน้าแรก", icon: "home", tab: "หน้าแรก" },
    { href: "/directory", label: `ทำเนียบ${w.member}`, icon: "users", tab: "ค้นหาเพื่อน" },
    ...(t.features.orgChart ? [{ href: "/org", label: `แผนผัง${w.cohort}`, icon: "tree", tab: w.cohort }] : []),
    ...(t.features.businessProfile ? [{ href: "/business", label: w.business, icon: "brief", tab: w.business }] : []),
    ...(c!.owner || c!.leads.length > 0 ? [{ href: "/admin", label: "ผู้ดูแล", icon: "shield" }] : []),
    { href: `/m/${c!.member!.id}`, label: "ฉัน", icon: "me", tab: "ฉัน", me: { name: `${c!.member!.firstName} ${c!.member!.lastName}`, src: avatarOf(c!.member!) } },
  ] : null;
  return (
    <html lang="th">
      <head><Fonts /></head>
      <body>
        {member ? <>
          <header className="top">
            <div className="top-in">
              <Link href="/" className="logo"><Logo /><span>{t.brand.short}</span></Link>
              <form action="/directory" className="gsearch" role="search"><Ic n="search" /><label className="sr" htmlFor="gq">ค้นหา{w.member}</label><input id="gq" name="q" type="search" placeholder="ค้นหาชื่อ บริษัท ธุรกิจ" /></form>
              <NavLinks items={nav!} />
            </div>
          </header>
          <main className="page" id="view">{children}</main>
          <TabBar items={nav!} />
        </> : <>
          {c?.auth && <header className="top"><div className="top-in"><Link href="/" className="logo"><Logo /><span>{t.brand.short}</span></Link>
            <form action="/logout" method="post" style={{ marginLeft: "auto" }}><button className="btn ghost sm">ออกจากระบบ</button></form></div></header>}
          <main className={c?.auth ? "page" : undefined}>{children}</main>
        </>}
        <footer className="foot"><Link href="/terms">เงื่อนไขการใช้งาน</Link> · <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></footer>
      </body>
    </html>
  );
}
