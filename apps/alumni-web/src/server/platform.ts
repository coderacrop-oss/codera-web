// Platform Console data. Everything goes through the platform_* SQL functions
// (prisma/local/platform.sql), which check the console account and write the audit log.
import { cache } from "react";
import { asApp } from "../lib/db";
import { currentUser } from "./auth";

export type ConsoleUser = { id: string; email: string; name: string; role: "OWNER" | "DEVELOPER" };
export type TenantRow = { id: string; name: string; code: string | null; short: string | null; status: string; reason: string | null; plan: string; createdAt: string;
  active: number; pending: number; roster: number; owners: number; domains: string[] };
export type TenantDetail = { tenant: Omit<TenantRow, "active" | "pending" | "roster" | "owners" | "domains">;
  members: { id: string; fn: string; ln: string; gen: string | null; status: string; method: string | null; at: string; roles: string[] }[];
  pending: { unit: string; fn: string; ln: string; at: string }[]; audit: { action: string; target: string | null; at: string }[] };
export type TeamRow = { id: string; email: string; name: string; role: string; disabled: boolean; lastLoginAt: string | null };
export type AuditRow = { who: string; tenantId: string | null; action: string; reason: string | null; diff: unknown; at: string };

async function call<T>(sql: string, ...args: unknown[]): Promise<T> {
  // sql is one of the fixed function calls below; values always go in as parameters.
  const rows = await asApp((tx) => tx.$queryRawUnsafe<{ r: T }[]>(sql, ...args));
  return rows[0]?.r as T;
}

/** The signed-in Google account's console row, or why there is none. */
export const consoleUser = cache(async (): Promise<{ me: ConsoleUser | null; email: string | null; disabled?: boolean }> => {
  const auth = await currentUser();
  if (!auth) return { me: null, email: null };
  const r = await call<(ConsoleUser & { disabled?: boolean }) | null>("select platform_login($1) as r", auth.email);
  if (!r) return { me: null, email: auth.email };
  if (r.disabled) return { me: null, email: auth.email, disabled: true };
  return { me: r, email: auth.email };
});

export const overview = (actor: string) => call<TenantRow[]>("select platform_overview($1) as r", actor);
export const tenantDetail = (actor: string, tid: string, reason: string) => call<TenantDetail | null>("select platform_tenant($1, $2, $3) as r", actor, tid, reason);
export const team = (actor: string) => call<TeamRow[]>("select platform_team($1) as r", actor);
export const audit = (actor: string) => call<AuditRow[]>("select platform_audit($1) as r", actor);
export const setStatus = (actor: string, tid: string, status: string, reason: string) => call<null>("select platform_set_status($1, $2, $3, $4)::text as r", actor, tid, status, reason);
export const teamAdd = (actor: string, email: string, name: string, role: string) => call<null>("select platform_team_add($1, $2, $3, $4)::text as r", actor, email, name, role);
export const teamToggle = (actor: string, id: string, disable: boolean) => call<null>("select platform_team_toggle($1, $2, $3)::text as r", actor, id, disable);
