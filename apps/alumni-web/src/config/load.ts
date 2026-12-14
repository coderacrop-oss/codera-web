// Reads tenants/*.json from disk. Used by the CLI scripts and tests (Node only).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkConfig, type TenantConfig } from "./schema";

export const TENANTS_DIR = join(import.meta.dirname, "../../tenants");

export type Loaded = { file: string; ok: true; config: TenantConfig } | { file: string; ok: false; errors: string[] };

export function loadAll(dir = TENANTS_DIR): Loaded[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((file) => {
      let raw: unknown;
      try { raw = JSON.parse(readFileSync(join(dir, file), "utf8")); }
      catch (e) { return { file, ok: false as const, errors: [`invalid JSON: ${(e as Error).message}`] }; }
      const r = checkConfig(raw);
      if (!r.ok) return { file, ok: false as const, errors: r.errors };
      if (file !== `${r.config.slug}.json`) return { file, ok: false as const, errors: [`file name must be ${r.config.slug}.json`] };
      return { file, ok: true as const, config: r.config };
    });
}

/** Cross-file rules: slug, orgCode and every domain must be unique across tenants. */
export function crossCheck(configs: TenantConfig[]): string[] {
  const errs: string[] = [];
  const seen = new Map<string, string>();
  for (const c of configs) {
    for (const [kind, v] of [["orgCode", c.orgCode], ...c.domains.map((d) => ["domain", d] as const)] as const) {
      const k = `${kind}:${v}`;
      if (seen.has(k)) errs.push(`${kind} ${v} is used by both ${seen.get(k)} and ${c.slug}`);
      else seen.set(k, c.slug);
    }
  }
  return errs;
}
