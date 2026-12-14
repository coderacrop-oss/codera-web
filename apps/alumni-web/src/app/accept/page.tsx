import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/server/context";
import { safeNext, TERMS_VER } from "@/server/rules";
import { AcceptForm } from "./form";

export const metadata: Metadata = { title: "ยอมรับเงื่อนไข" };

export default async function Accept({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const c = await requireAuth("/accept");
  if (!c.user) redirect("/join");
  if (c.termsOk) redirect(next);
  return (
    <div className="auth"><div className="card stack" style={{ maxWidth: 580 }}>
      <div><span className="eyebrow">ก่อนใช้งานต่อ</span><h1>เงื่อนไขการใช้งานและความเป็นส่วนตัว</h1></div>
      <p>{c.cfg.name.th} ใช้ระบบนี้เก็บข้อมูลเพื่อทำทำเนียบ ให้สมาชิกติดต่อกัน และส่งข่าวสาร กรุณาอ่านและกดยอมรับก่อนใช้งาน</p>
      <ul className="sm">
        <li>สมาชิกที่ยืนยันตัวตนแล้วเท่านั้นที่เห็นข้อมูลในทำเนียบ และคุณเลือกเองได้ว่าข้อมูลไหนใครเห็น</li>
        <li>คุณดาวน์โหลดข้อมูลของตัวเองหรือลบบัญชีได้ทุกเมื่อที่หน้า ความเป็นส่วนตัว</li>
        <li>ห้ามนำข้อมูลสมาชิกไปขายของ ส่งสแปม หรือเปิดเผยต่อบุคคลภายนอก</li>
      </ul>
      <p className="sm"><a href="/terms" target="_blank">อ่านเงื่อนไขการใช้งานฉบับเต็ม</a> · <a href="/privacy" target="_blank">อ่านนโยบายความเป็นส่วนตัวฉบับเต็ม</a></p>
      <AcceptForm version={TERMS_VER} next={next} />
      <form action="/logout" method="post"><button className="btn ghost">ออกจากระบบ</button></form>
    </div></div>
  );
}
