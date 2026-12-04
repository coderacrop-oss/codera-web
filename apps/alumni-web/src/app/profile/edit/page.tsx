import type { Metadata } from "next";
import { currentTenant } from "@/lib/tenant";
import { ExtraForm } from "./form";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์" };

export default async function EditProfile() {
  const t = await currentTenant();
  return (
    <>
      <h1>แก้ไขโปรไฟล์</h1>
      <p className="muted">ช่องด้านล่างมาจากการตั้งค่าของ{t.brand.short} ({t.fields.length} ช่อง) แต่ละสมาคมกำหนดเองได้ใน tenants/{t.slug}.json</p>
      {t.fields.length ? <ExtraForm fields={t.fields} /> : <p className="card">สมาคมนี้ยังไม่ได้เพิ่มช่องข้อมูลพิเศษ</p>}
    </>
  );
}
