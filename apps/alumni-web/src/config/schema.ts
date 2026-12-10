// Tenant config: one file per tenant at tenants/<slug>.json, validated here.
// CI runs `npm run tenant:validate` on every PR, and `tenant:create` refuses invalid files.
// It keeps every key the current edge function reads (orgCode, brand, signup, orgLevels,
// finance, line…) and adds slug, name, domains, terms and fields for the Next.js app.
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "slug: a-z 0-9 and '-', 3–40 chars");
const host = z.string().regex(/^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/, "domain must be a lowercase hostname");
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "colour must be #RRGGBB");
const key = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/, "key: letters, digits, underscore");

/** Words the UI uses. Every tenant can rename them (รุ่น vs ปีที่จบ, นิสิต vs นักเรียน …). */
export const Terms = z
  .object({
    member: z.string().default("สมาชิก"),
    members: z.string().default("ทำเนียบสมาชิก"),
    alumni: z.string().default("ศิษย์เก่า"),
    cohort: z.string().default("รุ่น"),
    room: z.string().default("ห้อง"),
    cohortLead: z.string().default("ประธานรุ่น"),
    business: z.string().default("ธุรกิจ"),
    donate: z.string().default("บริจาค"),
  })
  .partial()
  .default({});
export type Terms = z.infer<typeof Terms>;

const visibility = z.enum(["public", "members", "cohort", "private"]);

/** A profile field the tenant adds on top of the built-in ones. Stored in Member.extra[key]. */
export const Field = z
  .object({
    key,
    label: z.string().min(1),
    type: z.enum(["text", "textarea", "number", "select", "date", "url", "phone"]),
    required: z.boolean().default(false),
    options: z.array(z.string().min(1)).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    maxLength: z.number().int().positive().max(2000).optional(),
    help: z.string().optional(),
    visibility: visibility.default("members"),
    /** Show on the directory card and allow filtering on it. */
    directory: z.boolean().default(false),
  })
  .superRefine((f, ctx) => {
    if (f.type === "select" && !f.options?.length) ctx.addIssue({ code: "custom", message: `field ${f.key}: select needs options` });
    if (f.type !== "select" && f.options) ctx.addIssue({ code: "custom", message: `field ${f.key}: options only apply to select` });
    if (f.min !== undefined && f.max !== undefined && f.min > f.max) ctx.addIssue({ code: "custom", message: `field ${f.key}: min > max` });
  });
export type Field = z.infer<typeof Field>;

const OrgLevel = z.object({
  key,
  label: z.string().min(1),
  fromEntryYear: z.object({ base: z.number().int() }).optional(),
});

const MemberIdRule = z.object({
  length: z.number().int().positive(),
  levelDigit: z.object({ pos: z.number().int().min(0), value: z.string() }).optional(),
  facultyCode: z.object({ pos: z.number().int().min(0), value: z.string() }).optional(),
  entryYearDigits: z.tuple([z.number().int().min(0), z.number().int().positive()]).optional(),
});

const Signup = z.object({
  methods: z.array(z.enum(["leaderCode", "memberId", "rosterMatch", "invite"])).min(1),
  approval: z.enum(["autoIfVerified", "autoIfRosterMatch", "cohortLead", "admin"]),
  hint: z.string().max(200).optional(), // shown above the join form, e.g. demo IDs
  memberId: z
    .object({
      label: z.string(),
      format: z.string().optional(),
      rule: MemberIdRule.optional(),
      olderVerify: z.string().optional(),
      recentVerify: z.string().optional(),
      recentFromEntryYear: z.number().int().optional(),
    })
    .optional(),
  leaderCode: z
    .object({
      pattern: z.string().refine((p) => { try { new RegExp(p); return true; } catch { return false; } }, "leaderCode.pattern is not a valid regex"),
      ttlDays: z.number().int().min(1).max(90).default(7),
      issuedBy: z.enum(["cohortLead", "admin"]).default("cohortLead"),
      singleUse: z.boolean().default(true),
      prefix: z.string().optional(),
    })
    .optional(),
});

export const TenantConfig = z
  .object({
    schemaVersion: z.literal(1).default(1),
    slug,
    name: z.object({ th: z.string().min(1), en: z.string().optional() }),
    orgCode: z.string().regex(/^[A-Z0-9]{2,12}$/, "orgCode: 2–12 uppercase letters/digits"),
    ownerEmail: z.string().email().optional(),
    domains: z.array(host).min(1),
    brand: z
      .object({
        short: z.string().min(1),
        school: z.string().optional(),
        level: z.string().optional(),
        primary: hex.optional(),
        logo: z.string().optional(),
      }),
    terms: Terms,
    orgLevels: z.array(OrgLevel).min(1),
    auth: z.object({ google: z.boolean().default(true), emailOtp: z.boolean().default(true) }).default({ google: true, emailOtp: true }),
    signup: Signup,
    fields: z.array(Field).default([]),
    features: z
      .object({
        businessProfile: z.boolean().default(true),
        orgChart: z.boolean().default(true),
        excelImport: z.boolean().default(true),
        excelExport: z.boolean().default(false),
        broadcast: z.boolean().default(false),
        donation: z.boolean().default(false),
      })
      .default({ businessProfile: true, orgChart: true, excelImport: true, excelExport: false, broadcast: false, donation: false }),
    finance: z
      .object({
        legalName: z.string().optional(),
        address: z.string().optional(),
        taxId: z.string().regex(/^\d{13}$/).optional(),
        taxStatus: z.string().optional(),
        promptpay: z.string().optional(),
        bank: z.string().optional(),
      })
      .optional(),
    // Secrets (LINE channel token, mail keys) never live in tenants/*.json: the repo is public.
    // They are set per tenant in the database by the Platform Console.
    line: z.object({ oaId: z.string().regex(/^@[a-z0-9._-]+$/i) }).strict().optional(),
    test: z.boolean().optional(),
  })
  .strict()
  .superRefine((c, ctx) => {
    const keys = new Set<string>();
    for (const f of c.fields) {
      if (keys.has(f.key)) ctx.addIssue({ code: "custom", path: ["fields"], message: `duplicate field key ${f.key}` });
      keys.add(f.key);
    }
    if (new Set(c.domains).size !== c.domains.length) ctx.addIssue({ code: "custom", path: ["domains"], message: "duplicate domain" });
    if (c.signup.methods.includes("leaderCode") && !c.signup.leaderCode) ctx.addIssue({ code: "custom", path: ["signup", "leaderCode"], message: "leaderCode method needs signup.leaderCode" });
    if (c.signup.methods.includes("memberId") && !c.signup.memberId) ctx.addIssue({ code: "custom", path: ["signup", "memberId"], message: "memberId method needs signup.memberId" });
    if (c.features.donation && !c.finance?.legalName) ctx.addIssue({ code: "custom", path: ["finance"], message: "donation needs finance.legalName for receipts" });
  });
export type TenantConfig = z.infer<typeof TenantConfig>;

/** Parse and return a readable list of problems instead of throwing. */
export function checkConfig(input: unknown): { ok: true; config: TenantConfig } | { ok: false; errors: string[] } {
  const r = TenantConfig.safeParse(input);
  if (r.success) return { ok: true, config: r.data };
  return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
}
