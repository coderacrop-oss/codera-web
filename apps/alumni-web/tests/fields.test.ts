import { describe, expect, it } from "vitest";
import { checkExtra, visibleFields } from "@/config/fields";
import { allTerms, term } from "@/config/terms";
import type { Field } from "@/config/schema";

const F = (f: Partial<Field> & Pick<Field, "key" | "type">): Field =>
  ({ label: f.key, required: false, visibility: "members", directory: false, ...f }) as Field;

const cfg = {
  fields: [
    F({ key: "house", type: "select", options: ["แดง", "ฟ้า"], required: true }),
    F({ key: "year", type: "number", min: 2500, max: 2600 }),
    F({ key: "site", type: "url" }),
    F({ key: "tel", type: "phone", visibility: "cohort" }),
    F({ key: "bio", type: "textarea", maxLength: 10, visibility: "private" }),
    F({ key: "born", type: "date", visibility: "public" }),
  ],
};

describe("custom profile fields", () => {
  it("accepts valid input and drops unknown keys", () => {
    const r = checkExtra(cfg, { house: "แดง", year: "2550", site: "https://a.co", hack: "x" });
    expect(r).toEqual({ ok: true, values: { house: "แดง", year: 2550, site: "https://a.co" } });
  });
  it("empty optional fields are not set", () => {
    const r = checkExtra(cfg, { house: "ฟ้า", year: "", site: "", tel: "  " });
    expect(r.ok && r.values).toEqual({ house: "ฟ้า" });
  });
  it("required select must be one of the options", () => {
    expect(checkExtra(cfg, {}).ok).toBe(false);
    const r = checkExtra(cfg, { house: "ม่วง" });
    expect(!r.ok && r.errors.house).toMatch(/ตัวเลือก/);
  });
  it("checks number range, url scheme, phone, date and length", () => {
    const r = checkExtra(cfg, { house: "แดง", year: "1999", site: "http://a.co", tel: "abc", bio: "x".repeat(11), born: "1/1/2530" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["bio", "born", "site", "tel", "year"]);
  });
  it("visibility: others see members+public, cohort only when same cohort, private only self", () => {
    const keys = (rel: Parameters<typeof visibleFields>[1]) => visibleFields(cfg, rel).map((f) => f.key);
    expect(keys({ self: false, sameCohort: false, signedIn: false })).toEqual(["born"]);
    expect(keys({ self: false, sameCohort: false, signedIn: true })).toEqual(["house", "year", "site", "born"]);
    expect(keys({ self: false, sameCohort: true, signedIn: true })).toContain("tel");
    expect(keys({ self: true, sameCohort: true, signedIn: true })).toContain("bio");
  });
});

describe("terms", () => {
  it("uses tenant words and falls back to defaults", () => {
    const c = { terms: { cohort: "ปีที่จบ" } };
    expect(term(c, "cohort")).toBe("ปีที่จบ");
    expect(term(c, "room")).toBe("ห้อง");
    expect(allTerms(null).alumni).toBe("ศิษย์เก่า");
  });
});
