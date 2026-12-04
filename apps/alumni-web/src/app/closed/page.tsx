import type { Metadata } from "next";
import Link from "next/link";
import { tenantOrNull } from "@/lib/tenant";

export const metadata: Metadata = { title: "ปิดให้บริการชั่วคราว" };
export const dynamic = "force-dynamic";

export default async function Closed() {
  const t = await tenantOrNull();
  return (
    <div className="narrow stack" style={{ paddingTop: 48 }}>
      <div><span className="eyebrow">{t?.brand.short || "Alumni"}</span><h1>ปิดให้บริการชั่วคราว</h1>
        <p className="muted">community นี้ปิดการใช้งานชั่วคราว ข้อมูลของคุณยังอยู่ครบ ติดต่อผู้ดูแลสมาคมเพื่อสอบถาม</p></div>
      <div className="row"><Link className="btn" href="/start">เลือก community อื่น</Link><form action="/logout" method="post"><button className="btn ghost">ออกจากระบบ</button></form></div>
    </div>
  );
}
