import type { Metadata } from "next";
import { AuthSteps } from "@/components/auth-steps";
import Link from "next/link";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { requireAuth } from "@/server/context";
import { genOf } from "@/server/rules";
import { baseYear } from "@/server/signup";
import { allTerms } from "@/config/terms";
import { cookies } from "next/headers";
import { INVITE_COOKIE, readLink } from "@/server/invite-link";
import { JoinForm } from "./form";
import { otpRule } from "@/server/otp";
import { mailReady } from "@/server/mail";

export const metadata: Metadata = { title: "สมัครสมาชิก" };

/** rosterMatch checks the same roster hash as memberId; invite codes use the leader-code path. */
const joinMethods = (ms: string[]) => [...new Set(ms.map((m) => (m === "leaderCode" || m === "invite" ? "leaderCode" : "memberId")))];

export default async function Join() {
  const c = await requireAuth("/join");
  if (c.user && !["REJECTED", "DELETED"].includes(c.user.status) && c.member) redirect("/");
  const units = await withTenant(c.tid, (tx) => tx.orgUnit.findMany({ where: { tenantId: c.tid, level: "gen" }, select: { id: true }, orderBy: { sort: "desc" } }));
  const gens = units.map((u) => genOf(u.id)).filter((g): g is number => !!g);
  const w = allTerms(c.cfg);
  const token = (await cookies()).get(INVITE_COOKIE)?.value;
  const l = readLink(token);
  const link = l && l.tid === c.tid ? { token: token!, gen: l.gen } : null;
  const [fn, ...rest] = c.auth.name.split(" ");
  return (
    <div className="narrow stack">
      <AuthSteps at={3} />
      <div><span className="eyebrow">{c.cfg.brand.short} · {c.auth.email}</span><h1>สมัครสมาชิก</h1>
        <p className="muted">ยืนยันว่าเป็น{w.alumni}ครั้งเดียว แล้วใช้ทำเนียบได้ตลอด</p></div>
      {c.cfg.signup.hint && !link && <p className="joinhint">{c.cfg.signup.hint}</p>}
      {c.user?.status === "REJECTED" && <p className="err">คำขอครั้งก่อนไม่ผ่าน ตรวจข้อมูลแล้วส่งใหม่ได้</p>}
      {token && !link && <p className="err">ลิงก์ส่วนตัวที่เปิดมาหมดอายุหรือเป็นของ community อื่น ขอลิงก์ใหม่จากผู้ดูแล หรือสมัครด้วยวิธีด้านล่าง</p>}
      <div className="card"><JoinForm link={link} gens={gens} base={baseYear(c.cfg)} cohort={w.cohort} idLabel={c.cfg.signup.memberId?.label || "รหัสสมาชิก"}
        rule={c.cfg.signup.memberId?.rule ?? null} methods={joinMethods(c.cfg.signup.methods)} otp={otpRule(c.cfg, await mailReady(c.tid))} defaults={{ fn: fn || "", ln: rest.join(" ") }} /></div>
      <div className="row"><form action="/logout" method="post"><button className="btn ghost">ใช้บัญชี Google อื่น</button></form><Link className="btn ghost" href="/start">เลือก community อื่น</Link></div>
    </div>
  );
}
