import { describe, expect, it } from "vitest";
import { checkConfig, TenantConfig } from "@/config/schema";
import { crossCheck, loadAll } from "@/config/load";
import { buildConfig } from "@/config/create";
import { normaliseHost, tenantForHost, allTenants } from "@/config/registry";
import gen from "@/config/tenants.gen.json";

const loaded = loadAll();
const good = loaded.flatMap((l) => (l.ok ? [l.config] : []));
const demo = good.find((c) => c.slug === "demo-school")!;

describe("tenants/*.json", () => {
  it("every file passes zod", () => {
    expect(loaded.filter((l) => !l.ok)).toEqual([]);
    expect(good.length).toBeGreaterThanOrEqual(2);
  });
  it("no slug, orgCode or domain is shared", () => expect(crossCheck(good)).toEqual([]));
  it("tenants.gen.json is up to date", () => expect(JSON.parse(JSON.stringify(gen))).toEqual(JSON.parse(JSON.stringify(good))));
});

describe("config schema", () => {
  const base = JSON.parse(JSON.stringify(demo));
  const bad = (patch: (c: any) => void) => { const c = structuredClone(base); patch(c); return checkConfig(c); };

  it("rejects unknown top-level keys (typos)", () => expect(bad((c) => (c.featurs = {})).ok).toBe(false));
  it("rejects secrets in the file", () => expect(bad((c) => (c.line = { oaId: "@x", channelToken: "abc" })).ok).toBe(false));
  it("rejects bad slug and domain", () => {
    expect(bad((c) => (c.slug = "Bad Slug")).ok).toBe(false);
    expect(bad((c) => (c.domains = ["http://x.com"])).ok).toBe(false);
  });
  it("select field needs options", () => expect(bad((c) => c.fields.push({ key: "x", label: "X", type: "select" })).ok).toBe(false));
  it("duplicate field keys are rejected", () => expect(bad((c) => c.fields.push({ ...c.fields[0] })).ok).toBe(false));
  it("donation needs a legal name for receipts", () => expect(bad((c) => delete c.finance).ok).toBe(false));
  it("leaderCode method needs its settings", () => expect(bad((c) => (c.signup.methods = ["leaderCode"])).ok).toBe(false));
  it("invalid regex in leaderCode.pattern is caught", () => {
    const r = bad((c) => { c.signup.methods = ["leaderCode"]; c.signup.leaderCode = { pattern: "([" }; });
    expect(r.ok).toBe(false);
  });
  it("errors name the path", () => {
    const r = bad((c) => (c.orgCode = "x"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/^orgCode:/);
  });
  it("fills defaults", () => {
    const c = TenantConfig.parse({ ...base, fields: [{ key: "a", label: "A", type: "text" }], features: undefined, auth: undefined });
    expect(c.fields[0].visibility).toBe("members");
    expect(c.features.donation).toBe(false);
    expect(c.auth.emailOtp).toBe(true);
  });
});

describe("tenant:create", () => {
  const opts = { slug: "school-f", name: "สมาคมศิษย์เก่าโรงเรียน ฉ", orgCode: "schf", ownerEmail: "admin@school-f.ac.th" };
  it("builds a valid config with the platform domain", () => {
    const r = buildConfig(opts, good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.domains[0]).toBe("school-f.alumni.codera.app");
      expect(r.config.orgCode).toBe("SCHF");
    }
  });
  it("copies terms and fields from --from but not money or test settings", () => {
    const r = buildConfig({ ...opts, from: demo }, good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.terms).toEqual(demo.terms);
      expect(r.config.fields).toEqual(demo.fields);
      expect(r.config.finance).toBeUndefined();
      expect(r.config.features.donation).toBe(false);
    }
  });
  it("refuses an existing slug, orgCode or domain", () => {
    expect(buildConfig({ ...opts, slug: "cscu" }, good).ok).toBe(false);
    expect(buildConfig({ ...opts, orgCode: "CSCU" }, good).ok).toBe(false);
    expect(buildConfig({ ...opts, domains: ["cscu.alumni.codera.app"] }, good).ok).toBe(false);
  });
  it("refuses an invalid owner email", () => expect(buildConfig({ ...opts, ownerEmail: "nope" }, good).ok).toBe(false));
});

describe("host → tenant", () => {
  it("normalises port, case and trailing dot", () => expect(normaliseHost("CSCU.Alumni.Codera.App.:443")).toBe("cscu.alumni.codera.app"));
  it("finds each tenant by every domain", () => {
    for (const c of allTenants()) for (const d of c.domains) expect(tenantForHost(d)?.slug).toBe(c.slug);
  });
  it("unknown host gives null", () => expect(tenantForHost("evil.example.com")).toBeNull());
});
