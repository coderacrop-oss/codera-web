// Validate every tenants/*.json with zod and the cross-tenant rules.
//   npm run tenant:validate            check only (CI)
//   npm run tenant:validate -- --write also rebuild src/config/tenants.gen.json
//   npm run tenant:validate -- --check fail if tenants.gen.json is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crossCheck, loadAll } from "../src/config/load";

const GEN = join(import.meta.dirname, "../src/config/tenants.gen.json");
const loaded = loadAll();
let bad = 0;
for (const l of loaded) {
  if (l.ok) console.log(`ok   ${l.file}`);
  else { bad++; console.log(`FAIL ${l.file}`); for (const e of l.errors) console.log(`     - ${e}`); }
}
const configs = loaded.flatMap((l) => (l.ok ? [l.config] : []));
const cross = crossCheck(configs);
for (const e of cross) console.log(`FAIL ${e}`);
if (bad || cross.length) { console.log(`\n${bad + cross.length} problem(s)`); process.exit(1); }

const out = JSON.stringify(configs, null, 1) + "\n";
if (process.argv.includes("--write")) { writeFileSync(GEN, out); console.log(`wrote ${configs.length} tenant(s) to src/config/tenants.gen.json`); }
if (process.argv.includes("--check")) {
  let cur = ""; try { cur = readFileSync(GEN, "utf8"); } catch {}
  if (cur !== out) { console.log("src/config/tenants.gen.json is out of date: run npm run tenant:validate -- --write"); process.exit(1); }
}
console.log(`\n${configs.length} tenant(s) valid`);
