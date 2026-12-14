import { defineConfig, env } from "prisma/config";

// DATABASE_URL: the app connects as role app_user (cannot bypass RLS).
// DIRECT_URL is only used by migrate commands. Migrations stay in supabase/migrations;
// this app never runs `prisma migrate` against production.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: env("DATABASE_URL") },
});
