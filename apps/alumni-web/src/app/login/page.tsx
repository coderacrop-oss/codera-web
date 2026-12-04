import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCtx } from "@/server/context";
import { SUPABASE_KEY, SUPABASE_URL, testAuthOn } from "@/server/auth";
import { safeNext } from "@/server/rules";
import { allTerms } from "@/config/terms";
import { GoogleButton } from "./google";
import { Hero } from "@/components/hero";
import { testSignIn } from "./actions";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; e?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const c = await getCtx();
  if (c.auth) redirect(next);
  const w = allTerms(c.cfg);
  return (
    <div className="split">
      <Hero alumni={w.alumni} cohort={w.cohort} label={c.cfg.brand.short} />
      <section className="r">
        <div className="stack">
          <div><span className="eyebrow">{c.cfg.brand.short}</span><h1>เข้าสู่ระบบ</h1>
            <p className="muted">ใช้บัญชี Google แล้วยืนยันว่าเป็น{w.alumni}ครั้งเดียว</p></div>
          {sp.e && <p className="err" role="alert">เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง</p>}
          <GoogleButton url={SUPABASE_URL} anonKey={SUPABASE_KEY} next={next} />
          <p className="sm muted">การเข้าสู่ระบบและสมัครถือว่าคุณยอมรับ <a href="/terms">เงื่อนไขการใช้งาน</a> และ <a href="/privacy">นโยบายความเป็นส่วนตัว</a></p>
          {testAuthOn() && (
            <form action={testSignIn} className="stack test-login" aria-label="เข้าสู่ระบบทดสอบ">
              <p className="sm"><b>โหมดทดสอบ</b> ใช้ได้เฉพาะเครื่องพัฒนา</p>
              <input type="hidden" name="next" value={next} />
              <label>อีเมล<input name="email" type="email" required /></label>
              <label>รหัสผู้ใช้ทดสอบ<input name="sub" /></label>
              <label>ชื่อ<input name="name" /></label>
              <button className="btn">เข้าแบบทดสอบ</button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
