import { describe, expect, it } from "vitest";
import { rdDate, rdDeadline, splitName, tis620 } from "../src/server/edonation";

describe("e-Donation upload file", () => {
  it("splits a Thai title off the name", () => {
    expect(splitName("นางสาวกมลา ศรีสวัสดิ์")).toEqual({ title: "นางสาว", first: "กมลา", last: "ศรีสวัสดิ์" });
    expect(splitName("นาย อนันต์ รักเรียน")).toEqual({ title: "นาย", first: "อนันต์", last: "รักเรียน" });
    expect(splitName("สมชาย ใจ ดี")).toEqual({ title: "", first: "สมชาย", last: "ใจ ดี" });
  });
  it("writes the date as DDMMYYYY in the Buddhist year, Bangkok time", () => {
    expect(rdDate(new Date("2026-12-31T18:30:00Z"))).toBe("01012570"); // 01:30 on 1 Jan in Bangkok
    expect(rdDate(new Date("2026-03-05T03:00:00Z"))).toBe("05032569");
  });
  it("gives until the end of the 5th of the next month", () => {
    expect(rdDeadline(new Date("2026-12-20T05:00:00Z")).toISOString()).toBe("2027-01-05T16:59:59.000Z");
    expect(rdDeadline(new Date("2026-01-31T20:00:00Z")).toISOString()).toBe("2026-03-05T16:59:59.000Z"); // already 1 Feb in Bangkok
  });
  it("encodes Thai as Windows-874", () => {
    expect([...tis620("ก\tA1")]).toEqual([0xa1, 0x09, 0x41, 0x31]);
    expect([...tis620("ศรีสวัสดิ์")]).toEqual([0xc8, 0xc3, 0xd5, 0xca, 0xc7, 0xd1, 0xca, 0xb4, 0xd4, 0xec]);
  });
});
