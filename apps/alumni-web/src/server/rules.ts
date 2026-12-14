// Pure rules shared by pages and server actions. Mirrors the current edge function so both
// systems treat members the same while screens move over.

export const TERMS_VER = "2026-12-04";
export type Visibility = "PUBLIC_MEMBERS" | "SAME_UNIT" | "ADMINS" | "HIDDEN";
export const VIS: Visibility[] = ["PUBLIC_MEMBERS", "SAME_UNIT", "ADMINS", "HIDDEN"];
export const VIS_LABEL: Record<Visibility, string> = {
  PUBLIC_MEMBERS: "ทุกคนที่เป็นสมาชิก", SAME_UNIT: "เฉพาะรุ่นเดียวกัน", ADMINS: "เฉพาะผู้ดูแล", HIDDEN: "ซ่อน",
};
export const asVis = (v: unknown, d: Visibility = "SAME_UNIT"): Visibility => (VIS.includes(v as Visibility) ? (v as Visibility) : d);
export const CONTACT_KINDS = ["phone", "line", "email", "linkedin", "facebook", "website"] as const;
export const CONTACT_LABEL: Record<string, string> = { phone: "เบอร์โทร", line: "LINE", email: "อีเมล", linkedin: "LinkedIn", facebook: "Facebook", website: "เว็บไซต์" };

export type Role = { role: string; unitId: string | null };
export const genOf = (unitId: string | null | undefined) => {
  const n = Number(String(unitId || "").split("-g")[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
};
export const isOwner = (roles: Role[]) => roles.some((r) => r.role === "OWNER" || r.role === "DATA_ADMIN");
export const leadGens = (roles: Role[]) => roles.filter((r) => r.role === "UNIT_ADMIN").map((r) => genOf(r.unitId)).filter((g): g is number => g !== null);

/** Can a viewer see a field with visibility v on a member of targetGen? */
export function canSee(v: string | undefined, viewer: { roles: Role[]; gen: number | null }, targetGen: number | null, self: boolean): boolean {
  if (self) return true;
  if (v === "HIDDEN") return false;
  if (isOwner(viewer.roles)) return true;
  const leads = leadGens(viewer.roles);
  if (v === "ADMINS") return targetGen !== null && leads.includes(targetGen);
  if (v === "SAME_UNIT") return (viewer.gen !== null && viewer.gen === targetGen) || (targetGen !== null && leads.includes(targetGen));
  return true;
}

/** Member ID check from the tenant's signup rule (e.g. Chula: YY 3 NNNNN FF). */
export function memberIdChecks(id: string, entryYear: number, rule?: { length: number; levelDigit?: { pos: number; value: string }; facultyCode?: { pos: number; value: string } } | null): [string, boolean][] {
  const d = String(id || "").trim();
  if (!rule?.facultyCode) return [["3 ถึง 30 ตัวอักษร ใช้ตัวอักษร ตัวเลข และขีด", /^[A-Za-z0-9-]{3,30}$/.test(d)]];
  const y = String(entryYear).slice(-2);
  return [
    [`เป็นตัวเลข ${rule.length} หลัก`, new RegExp(`^\\d{${rule.length}}$`).test(d)],
    [`ขึ้นต้นด้วย ${y} ตรงกับปีที่เข้า ${entryYear}`, d.slice(0, 2) === y],
    ...(rule.levelDigit ? [[`หลักที่ ${rule.levelDigit.pos + 1} เป็น ${rule.levelDigit.value}`, d.charAt(rule.levelDigit.pos) === rule.levelDigit.value] as [string, boolean]] : []),
    [`ลงท้ายด้วย ${rule.facultyCode.value} (รหัสคณะ)`, d.slice(-2) === rule.facultyCode.value],
  ];
}
export const memberIdOk = (...a: Parameters<typeof memberIdChecks>) => memberIdChecks(...a).every((c) => c[1]);

export const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

/** Only same-site paths, so ?next= can't send people elsewhere. */
export const safeNext = (v: unknown) => {
  const s = String(v || "/");
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
};
