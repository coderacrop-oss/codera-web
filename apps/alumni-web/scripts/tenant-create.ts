// Create a tenant: write tenants/<slug>.json (for the PR), and with --apply also
// create the Tenant, Domain and TenantConfigVersion rows.
//
//   npm run tenant:create -- --slug school-f --name "สมาคมศิษย์เก่าโรงเรียน ฉ" \
//        --org-code SCHF --owner admin@school-f.ac.th [--domain alumni.school-f.ac.th] [--from demo-school]
//   ... --apply   (needs DATABASE_URL for the platform_admin role; run on staging first)
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { buildConfig } from "../src/config/create";
import { loadAll, TENANTS_DIR } from "../src/config/load";

const { values: a } = parseArgs({
  options: {
    slug: { type: "string" }, name: { type: "string" }, "org-code": { type: "string" }, owner: { type: "string" },
    domain: { type: "string", multiple: true }, from: { type: "string" }, apply: { type: "boolean", default: false },
  },
});
const need = ["slug", "name", "org-code", "owner"] as const;
const missing = need.filter((k) => !a[k]);
if (missing.length) { console.error(`missing: ${missing.map((k) => "--" + k).join(" ")}`); process.exit(2); }

const loaded = loadAll();
const existing = loaded.flatMap((l) => (l.ok ? [l.config] : []));
const from = a.from ? existing.find((c) => c.slug === a.from) : undefined;
if (a.from && !from) { console.error(`--from ${a.from}: no such tenant`); process.exit(2); }

const r = buildConfig({ slug: a.slug!, name: a.name!, orgCode: a["org-code"]!, ownerEmail: a.owner!, domains: a.domain, from }, existing);
if (!r.ok) { console.error("config is not valid:"); for (const e of r.errors) console.error("  - " + e); process.exit(1); }
const cfg = r.config;
const file = join(TENANTS_DIR, `${cfg.slug}.json`);
writeFileSync(file, JSON.stringify(cfg, null, 2) + "\n");
console.log(`wrote tenants/${cfg.slug}.json`);
execFileSync("npx", ["tsx", join(import.meta.dirname, "tenant-validate.ts"), "--write"], { stdio: "inherit" });

if (!a.apply) {
  console.log("\nnext: open a PR with this file. After CI passes, run again with --apply on staging, then on production.");
  process.exit(0);
}

const db = await (await import("../src/lib/db")).db();
const dbCfg = cfg;
await db.$transaction(async (tx) => {
  const t = await tx.tenant.upsert({
    where: { slug: cfg.slug },
    // id = slug, same as the current system, so unit ids stay "<tenant>-g<gen>".
    create: { id: cfg.slug, slug: cfg.slug, name: cfg.name.th, status: "PROVISIONING", config: dbCfg as object },
    update: { name: cfg.name.th, config: dbCfg as object, configVer: { increment: 1 } },
  });
  for (const [i, host] of cfg.domains.entries()) {
    const d = await tx.domain.findUnique({ where: { host } });
    if (d && d.tenantId !== t.id) throw new Error(`domain ${host} already belongs to another tenant`);
    if (!d) await tx.domain.create({ data: { host, tenantId: t.id, primary: i === 0 } });
  }
  let sha: string | null = null;
  try { sha = execFileSync("git", ["rev-parse", "HEAD"]).toString().trim(); } catch {}
  await tx.tenantConfigVersion.create({ data: { tenantId: t.id, version: t.configVer, config: dbCfg as object, gitSha: sha } });
  console.log(`applied: tenant ${t.slug} (${t.id}) config v${t.configVer}, ${cfg.domains.length} domain(s)`);
});
await db.$disconnect();
