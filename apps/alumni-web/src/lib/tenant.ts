// Resolve the tenant for the current request. A visitor who picked a community by its org
// code (or opened a personal invite link) carries an "alumni-org" cookie with its slug; that
// wins. Otherwise the Host header decides, so each community's own domain still works.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { normaliseHost, tenantBySlug, tenantForHost } from "../config/registry";
import type { TenantConfig } from "../config/schema";

export const ORG_COOKIE = "alumni-org";
export const orgCookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 };

/**
 * The host the visitor typed. Behind a proxy (Vercel, Cloudflare) and on Next's own internal
 * fetch after a server action redirect, Host is the upstream address and the real one is in
 * x-forwarded-host, so that wins when present.
 */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return normaliseHost((h.get("x-forwarded-host") || h.get("host") || "").split(",")[0]);
}

/** The community picked by cookie, if it names a known one. */
export async function pickedTenant(): Promise<TenantConfig | null> {
  const slug = (await cookies()).get(ORG_COOKIE)?.value;
  return slug ? tenantBySlug(slug) : null;
}

export async function tenantOrNull(): Promise<TenantConfig | null> {
  return (await pickedTenant()) ?? tenantForHost(await requestHost());
}

/** For pages: with no community picked and an unknown host, go to the org code page. */
export async function currentTenant(): Promise<TenantConfig> {
  const t = await tenantOrNull();
  if (!t) redirect("/start");
  return t;
}
