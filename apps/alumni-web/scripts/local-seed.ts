// Fill a local PGlite database with demo tenants, cohorts and test members, so the app
// can run end to end without a real database or Google.
//
//   DATABASE_URL=pglite:.local-db npm run db:seed
//   DATABASE_URL=pglite:.local-db ALUMNI_TEST_AUTH=1 npm run dev   → http://demo-school.localhost:3000
//
// Test users sign in on /login with the test form (sub = the key below).
import { createHash } from "node:crypto";
import { allTenants } from "../src/config/registry";
import { TERMS_VER } from "../src/server/rules";

if (!(process.env.DATABASE_URL || "").startsWith("pglite:")) { console.error("local-seed only runs against DATABASE_URL=pglite:…"); process.exit(1); }
const db = await (await import("../src/lib/db")).db();
const id = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

type P = { sub: string; fn: string; ln: string; gen: number; status?: "ACTIVE" | "PENDING"; terms?: boolean; role?: "OWNER" | "UNIT_ADMIN";
  nick?: string; headline?: string; city?: string; about?: string; contacts?: [string, string, string][]; listed?: boolean };
const PEOPLE: P[] = [
  { sub: "owner", fn: "สมชาย", ln: "ใจดี", gen: 30, role: "OWNER", nick: "ชาย", headline: "ผู้จัดการ · ธนาคารกรุงเทพ", city: "กรุงเทพฯ",
    contacts: [["phone", "0812345678", "SAME_UNIT"], ["email", "somchai@example.com", "PUBLIC_MEMBERS"]] },
  { sub: "lead31", fn: "วิภา", ln: "สายสุข", gen: 31, role: "UNIT_ADMIN", nick: "วิ", headline: "ครู · โรงเรียนสาธิต", city: "นนทบุรี" },
  { sub: "mem30", fn: "อนันต์", ln: "รักเรียน", gen: 30, headline: "วิศวกร · SCG", city: "ระยอง", about: "ชอบปั่นจักรยาน ยินดีช่วยน้อง ๆ เรื่องงานวิศวกรรม",
    contacts: [["phone", "0899999999", "SAME_UNIT"], ["line", "anan.r", "PUBLIC_MEMBERS"], ["email", "anan@example.com", "ADMINS"]] },
  { sub: "mem31", fn: "กมลา", ln: "ศรีสวัสดิ์", gen: 31, headline: "แพทย์ · รพ.รามาธิบดี", city: "กรุงเทพฯ",
    contacts: [["phone", "0811111111", "SAME_UNIT"], ["line", "kamala", "HIDDEN"]] },
  { sub: "hidden31", fn: "ปกรณ์", ln: "เงียบ", gen: 31, listed: false },
  { sub: "oldterms", fn: "ธนา", ln: "ยังไม่ยอมรับ", gen: 30, terms: false },
  { sub: "pending31", fn: "รอ", ln: "อนุมัติ", gen: 31, status: "PENDING" },
];

for (const cfg of allTenants()) {
  const tid = cfg.slug;
  if (await db.tenant.findUnique({ where: { id: tid } })) { console.log(`skip ${tid}: already seeded`); continue; }
  await db.tenant.create({ data: { id: tid, slug: cfg.slug, name: cfg.name.th, status: "ACTIVE", config: cfg as object } });
  for (const [i, host] of cfg.domains.entries()) await db.domain.create({ data: { host, tenantId: tid, primary: i === 0, verified: true } });
  await db.orgUnit.createMany({ data: Array.from({ length: 40 }, (_, i) => ({ id: `${tid}-g${i + 1}`, tenantId: tid, level: "gen", name: String(i + 1), sort: i + 1, path: `/g${i + 1}/` })) });
  // Roster: "DEMO32" in cohort 32 joins without approval.
  await db.rosterHash.create({ data: { tenantId: tid, hash: sha(`${tid}:DEMO32`), gen: 32, source: "seed" } });
  for (const p of PEOPLE) {
    const uid = id(), mid = id(), status = p.status ?? "ACTIVE", unitId = `${tid}-g${p.gen}`;
    await db.user.create({ data: { id: uid, tenantId: tid, email: `${p.sub}@example.com`, authSub: "test:" + p.sub, status, emailVerifiedAt: new Date() } });
    await db.member.create({ data: { id: mid, tenantId: tid, userId: uid, status, firstName: p.fn, lastName: p.ln, nickname: p.nick ?? null, headline: p.headline ?? null,
      city: p.city ?? null, about: p.about ?? null, listed: p.listed ?? true, extra: { gen: p.gen, method: "seed" } } });
    await db.memberUnit.create({ data: { memberId: mid, unitId, tenantId: tid, verified: status === "ACTIVE" } });
    await db.signupRequest.create({ data: { id: id(), tenantId: tid, userId: uid, unitId, match: status === "ACTIVE" ? "EXACT" : "NONE",
      submitted: { fn: p.fn, ln: p.ln, gen: p.gen, sid: status === "ACTIVE" ? "" : "ZZ999" }, decision: status === "ACTIVE" ? "approved" : null, decidedAt: status === "ACTIVE" ? new Date() : null } });
    if (p.role) await db.adminRole.create({ data: { id: id(), tenantId: tid, userId: uid, role: p.role, unitId: p.role === "UNIT_ADMIN" ? unitId : null, grantedBy: "seed" } });
    if (p.terms !== false) await db.consentRecord.createMany({ data: ["terms", "privacy"].map((kind) => ({ id: id(), tenantId: tid, userId: uid, kind, version: TERMS_VER, granted: true })) });
    for (const [kind, value, visibility] of p.contacts ?? []) await db.contact.create({ data: { id: id(), tenantId: tid, memberId: mid, kind, value, visibility: visibility as "SAME_UNIT" } });
    if (p.sub === "mem30") {
      await db.job.create({ data: { id: id(), tenantId: tid, memberId: mid, company: "SCG", title: "วิศวกรกระบวนการ", current: true } });
      await db.business.create({ data: { id: id(), tenantId: tid, memberId: mid, name: "ร้านกาแฟรักเรียน", category: "ร้านอาหาร", detail: "กาแฟคั่วเองจากดอยช้าง ส่วนลด 10% สำหรับศิษย์เก่า", phone: "021234567", visibility: "PUBLIC_MEMBERS", ownerRole: "เจ้าของ" } });
    }
    if (p.sub === "mem31") await db.business.create({ data: { id: id(), tenantId: tid, memberId: mid, name: "คลินิกหมอกมลา", category: "สุขภาพ", detail: "ตรวจสุขภาพประจำปี", visibility: "SAME_UNIT" } });
  }
  const cp = id();
  await db.campaign.create({ data: { id: cp, tenantId: tid, name: "กองทุนทุนการศึกษา 2570", kind: "donation", goal: 500000, endsAt: new Date(Date.now() + 60 * 864e5), detail: "ทุนการศึกษาสำหรับนักเรียนที่ขาดแคลน", status: "open" } });
  const m30 = await db.member.findFirst({ where: { tenantId: tid, user: { authSub: "test:mem30" } }, select: { id: true } });
  const pl = id();
  await db.pledge.create({ data: { id: pl, tenantId: tid, campaignId: cp, memberId: m30!.id, kind: "donation", payerType: "person", payerName: "อนันต์ รักเรียน", amount: 2000 } });
  await db.payment.create({ data: { id: id(), tenantId: tid, pledgeId: pl, method: "promptpay", amount: 2000, status: "pending" } });
  console.log(`seeded ${tid}: ${cfg.domains.join(", ")} · ${PEOPLE.length} people`);
}
// A Platform Console owner for the console pages (test sign-in with this email).
if (!(await db.platformUser.findUnique({ where: { email: "console@example.com" } })))
  await db.platformUser.create({ data: { id: id(), email: "console@example.com", name: "ทีมทดสอบ", role: "OWNER" } });
await db.$disconnect();
