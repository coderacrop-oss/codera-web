import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth } from "@/server/context";
import { allTerms } from "@/config/terms";

export const metadata: Metadata = { title: "รอตรวจสอบ" };
export const dynamic = "force-dynamic";

export default async function Pending() {
  const c = await requireAuth("/pending");
  if (!c.user) redirect("/join");
  if (c.user.status === "ACTIVE") redirect("/");
  const w = allTerms(c.cfg);
  return (
    <div className="narrow stack">
      <span className="eyebrow">ขั้นสุดท้าย</span>
      <h1>ส่งคำขอแล้ว</h1>
      <p className="muted">{w.cohortLead}หรือผู้ดูแลจะตรวจว่าตรงกับรายชื่อ{w.alumni} แล้วระบบจะเปิดให้ใช้งาน</p>
      <div className="row"><a className="btn pri" href="/pending">ตรวจสถานะอีกครั้ง</a>
        <form action="/logout" method="post"><button className="btn">ออกจากระบบ</button></form></div>
    </div>
  );
}
