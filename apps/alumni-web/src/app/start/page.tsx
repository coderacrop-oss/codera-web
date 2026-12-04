import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/server/auth";
import { myCommunities } from "@/server/communities";
import { tenantOrNull } from "@/lib/tenant";
import { Logo } from "@/components/icons";
import { pickOrgAction } from "./actions";
import { AuthSteps } from "@/components/auth-steps";

export const metadata: Metadata = { title: "เลือก community" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, [string, string]> = { ACTIVE: ["ใช้งาน", "p-ok"], PENDING: ["รออนุมัติ", "p-wait"], REJECTED: ["ไม่ผ่าน", "p-bad"], SUSPENDED: ["ระงับ", "p-bad"] };

export default async function Start({ searchParams }: { searchParams: Promise<{ e?: string; code?: string }> }) {
  const sp = await searchParams;
  const [me, cur] = await Promise.all([currentUser(), tenantOrNull()]);
  const mine = me ? await myCommunities(me.sub) : [];
  return (
    <div className="auth">
      <section className="art">
        <div className="logo alog"><Logo /><span className="lt"><b>Alumni Community</b><small>ทำเนียบศิษย์เก่า</small></span></div>
        <div className="stackv">
          <h1>หนึ่งบัญชี<br />เข้าได้ <em>ทุก community</em></h1>
          <p style={{ color: "#3a3a36", maxWidth: "44ch", fontSize: 18 }}>ใส่รหัสองค์กรที่ได้จากสมาคม แล้วยืนยันตัวตนด้วยรหัสของคุณ แต่ละ community เก็บโปรไฟล์แยกกัน ไม่ข้ามกัน</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure className="hph"><img src="/img/hero.jpg" alt="" /></figure>
      </section>
      <section className="frm">
        <AuthSteps at={1} />
        <div><h1>เข้าสู่ community</h1><p className="muted" style={{ marginTop: 6 }}>ใส่รหัสองค์กร หรือกดลิงก์ส่วนตัวที่ได้รับจากผู้ดูแล</p></div>
        {sp.e === "code" && <p className="err" role="alert">ไม่พบรหัสองค์กร {sp.code ? `"${sp.code}"` : ""} ตรวจตัวสะกดอีกครั้ง</p>}
        {sp.e === "link" && <p className="err" role="alert">ลิงก์นี้หมดอายุหรือไม่ถูกต้อง ขอลิงก์ใหม่จากผู้ดูแล หรือใส่รหัสองค์กรแทน</p>}
        <form action={pickOrgAction} className="stackv">
          <label className="f" htmlFor="org-code">รหัสองค์กร<input className="t" id="org-code" name="code" required maxLength={12} autoCapitalize="characters" autoComplete="off" defaultValue={sp.code || ""} placeholder="เช่น CSCU" style={{ textTransform: "uppercase" }} /></label>
          <button className="btn pri">ถัดไป</button>
        </form>
        {mine.length > 0 && <>
          <div className="sep" />
          <div className="stackv"><h2 style={{ fontSize: 18 }}>community ของคุณ</h2><p className="sm muted" style={{ marginTop: -6 }}>{me!.email}</p>
            {mine.map((m) => (
              <form key={m.slug} action={pickOrgAction} className="row between card" style={{ padding: "12px 14px" }}>
                <input type="hidden" name="slug" value={m.slug} />
                <span><b>{m.brand}</b><br /><span className="sm muted">{m.member || m.name}</span> <span className={"pill " + (STATUS[m.status]?.[1] || "p-n")}>{STATUS[m.status]?.[0] || m.status}</span></span>
                <button className="btn sm ink">{cur?.slug === m.slug ? "อยู่ที่นี่" : "เข้า"}</button>
              </form>
            ))}
          </div>
        </>}
        {cur && <p className="sm"><Link className="lnk" href="/">กลับไป {cur.brand.short}</Link></p>}
      </section>
    </div>
  );
}
