// Resolve the tenant for the current request from the Host header.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { tenantForHost } from "../config/registry";
import type { TenantConfig } from "../config/schema";

export async function tenantOrNull(): Promise<TenantConfig | null> {
  return tenantForHost((await headers()).get("host"));
}

/** For pages: an unknown host renders the 404 page. */
export async function currentTenant(): Promise<TenantConfig> {
  const t = await tenantOrNull();
  if (!t) notFound();
  return t;
}
