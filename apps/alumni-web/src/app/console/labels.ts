export const STATUS: Record<string, [string, string]> = {
  ACTIVE: ["เปิดใช้งาน", "p-ok"], SUSPENDED: ["ปิดชั่วคราว", "p-bad"], SUSPENDED_READONLY: ["อ่านอย่างเดียว", "p-warn"], ARCHIVED: ["เก็บถาวร", "p-n"], PROVISIONING: ["กำลังตั้งค่า", "p-wait"],
};
export const n = (x: number) => x.toLocaleString("th-TH");
export const when = (s: string | null) => (s ? new Date(s).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : "-");
