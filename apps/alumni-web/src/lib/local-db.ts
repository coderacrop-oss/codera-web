// In-process Postgres (PGlite) for development and tests. Builds the schema from
// prisma/local/schema.sql and the RLS policies from prisma/local/rls.sql on first open.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const ROOT = process.cwd();

export async function openLocal(dir: string): Promise<PGlite> {
  const path = dir === "memory" ? undefined : join(/*turbopackIgnore: true*/ ROOT, dir);
  const fresh = !path || !existsSync(join(path, "PG_VERSION"));
  const pg = await PGlite.create(path, { extensions: { citext, pg_trgm } });
  if (fresh) {
    await pg.exec("create extension if not exists citext; create extension if not exists pg_trgm;");
    await pg.exec(readFileSync(join(/*turbopackIgnore: true*/ ROOT, "prisma/local/schema.sql"), "utf8"));
    await pg.exec(readFileSync(join(/*turbopackIgnore: true*/ ROOT, "prisma/local/rls.sql"), "utf8"));
  }
  // Console functions: CREATE OR REPLACE, so existing local databases pick up changes too.
  await pg.exec(readFileSync(join(/*turbopackIgnore: true*/ ROOT, "prisma/local/platform.sql"), "utf8"));
  await pg.exec(readFileSync(join(/*turbopackIgnore: true*/ ROOT, "prisma/local/secrets.sql"), "utf8"));
  return pg;
}
