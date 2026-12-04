// Resolve the tenant for the current request from the Host header.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { normaliseHost, tenantForHost } from "../config/registry";
import type { TenantConfig } from "../config/schema";

/**
 * The host the visitor typed. Behind a proxy (Vercel, Cloudflare) and on Next's own internal
 * fetch after a server action redirect, Host is the upstream address and the real one is in
 * x-forwarded-host, so that wins when present.
 */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return normaliseHost((h.get("x-forwarded-host") || h.get("host") || "").split(",")[0]);
}

export async function tenantOrNull(): Promise<TenantConfig | null> {
  return tenantForHost(await requestHost());
}

/** For pages: an unknown host renders the 404 page. */
export async function currentTenant(): Promise<TenantConfig> {
  const t = await tenantOrNull();
  if (!t) notFound();
  return t;
}
