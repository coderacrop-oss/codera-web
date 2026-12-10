import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCtx } from "@/server/context";
import { SUPABASE_KEY, SUPABASE_URL, testAuthOn } from "@/server/auth";
import { safeNext } from "@/server/rules";
import { allTerms } from "@/config/terms";
import { GoogleButton } from "./google";
import { Hero } from "@/components/hero";
import { testSignIn } from "./actions";
import { withTenant } from "@/lib/db";
import { activeCount, hasRooms } from "@/server/shell";
import Link from "next/link";
import { AuthSteps } from "@/components/auth-steps";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; e?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const c = await getCtx();
  if (c.auth) redirect(next);
  const w = allTerms(c.cfg);
  const count = await withTenant(c.tid, (tx) => activeCount(tx, c.tid)).catch(() => 0);
  return (
    <div className="auth">
      <Hero brand={c.cfg.brand.short} alumni={w.alumni} cohort={w.cohort} rooms={hasRooms(c.cfg)} count={count} />
      <section className="frm">
        <AuthSteps at={2} />
        <div><h1>เข้าด้วย Google</h1><p className="muted" style={{ marginTop: 6 }}>ครั้งแรกหรือเคยเข้าแล้วก็กดปุ่มเดียวกัน ถ้ายังไม่เคยยืนยันว่าเป็น{w.alumni} ระบบจะพาไปขั้นถัดไปเอง</p></div>
        {sp.e && <p className="err" role="alert">เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง</p>}
        <div className="stackv">
          <div className="orgline"><span><b>{c.cfg.brand.short}</b>{c.cfg.orgCode && <span className="sm muted"> · รหัส {c.cfg.orgCode}</span>}</span><Link className="lnk sm" href="/start">เปลี่ยน</Link></div>
          <GoogleButton url={SUPABASE_URL} anonKey={SUPABASE_KEY} next={next} />
          <p className="gnote">ระบบจะพาไปเลือกบัญชี Google แล้วกลับมาที่หน้านี้</p>
        </div>
        <div className="sep" />
        <p className="note">การเข้าสู่ระบบถือว่าคุณยอมรับ <Link href="/terms">เงื่อนไขการใช้งาน</Link> และ <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></p>
        {testAuthOn() && (
          <form action={testSignIn} className="stackv test-login" aria-label="เข้าสู่ระบบทดสอบ">
            <p className="sm"><b>โหมดทดสอบ</b> ใช้ได้เฉพาะเครื่องพัฒนา</p>
            <input type="hidden" name="next" value={next} />
            <div className="fg"><label className="f">อีเมล<input className="t" name="email" type="email" required /></label>
              <label className="f">รหัสผู้ใช้ทดสอบ<input className="t" name="sub" /></label></div>
            <label className="f">ชื่อ<input className="t" name="name" /></label>
            <button className="btn">เข้าแบบทดสอบ</button>
          </form>
        )}
      </section>
    </div>
  );
}
