import { describe, expect, it } from "vitest";
import { thDate, thYear } from "@/server/donation";

// ใบเสร็จต้องใช้วันและปีตามเวลาไทย (UTC+7) ไม่ใช่ UTC
describe("receipt date and number year", () => {
  it("00:30 on 1 Jan in Bangkok is already the new Thai year", () => {
    const d = new Date("2026-12-31T17:30:00Z"); // 1 ม.ค. 2570 00:30 เวลาไทย
    expect(thYear(d)).toBe(2570);
    expect(thDate(d)).toBe("1 ม.ค. 2570");
  });
  it("06:59 Bangkok keeps the Bangkok date", () => {
    const d = new Date("2027-03-14T23:59:00Z"); // 15 มี.ค. 2570 06:59 เวลาไทย
    expect(thDate(d)).toBe("15 มี.ค. 2570");
    expect(thYear(d)).toBe(2570);
  });
  it("late evening 31 Dec in Bangkok is still the old year", () => {
    expect(thYear(new Date("2026-12-31T16:59:00Z"))).toBe(2569);
  });
});
