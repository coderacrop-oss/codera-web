import { currentTenant } from "@/lib/tenant";
import { allTerms } from "@/config/terms";

export default async function Home() {
  const t = await currentTenant();
  const w = allTerms(t);
  return (
    <>
      <h1>{t.name.th}</h1>
      <p className="muted">ระบบ{w.alumni}สำหรับ{w.member}ที่ยืนยันตัวตนแล้ว จัดกลุ่มตาม{t.orgLevels.map((l) => l.label).join(" → ")}</p>
      <div className="card">
        <h2>เปิดใช้อยู่</h2>
        {Object.entries(t.features).filter(([, on]) => on).map(([k]) => <span className="pill" key={k}>{FEATURE[k] ?? k}</span>)}
      </div>
    </>
  );
}

const FEATURE: Record<string, string> = {
  businessProfile: "ธุรกิจศิษย์เก่า", orgChart: "แผนผังรุ่น", excelImport: "นำเข้ารายชื่อ",
  excelExport: "ส่งออกรายชื่อ", broadcast: "บรอดแคสต์", donation: "บริจาคและใบเสร็จ",
};
