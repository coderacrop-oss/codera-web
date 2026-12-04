import Link from "next/link";
import { Logo } from "@/components/icons";
import { consoleUser } from "@/server/platform";
import { ConsoleMenu } from "./menu";

export const dynamic = "force-dynamic";

// The console's own frame: no community top bar, a menu on the left once signed in.
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const { me, email } = await consoleUser();
  return (
    <>
      <header className="top"><div className="top-in">
        <Link href="/console" className="logo"><Logo /><span>Platform Console</span></Link>
        {email && <div className="row" style={{ marginLeft: "auto", gap: 10 }}>
          <span className="sm muted">{email}{me ? ` · ${me.role === "OWNER" ? "เจ้าของ" : "นักพัฒนา"}` : ""}</span>
          <form action="/logout" method="post"><input type="hidden" name="next" value="/console" /><button className="btn ghost sm">ออกจากระบบ</button></form>
        </div>}
      </div></header>
      <main className="page" id="view">
        {me ? <div className="gf ga">
          <aside className="card sticky" style={{ padding: 10 }} aria-label="เมนู Console"><span className="eyebrow" style={{ padding: "6px 12px 0" }}>PLATFORM CONSOLE</span><ConsoleMenu /></aside>
          <div className="stack">{children}</div>
        </div> : children}
      </main>
    </>
  );
}
