"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tenantBySlug } from "@/config/registry";
import { ORG_COOKIE, orgCookieOpts } from "@/lib/tenant";
import { byOrgCode } from "@/server/communities";

/** Pick a community by its org code, or by slug from the "your communities" list. */
export async function pickOrgAction(form: FormData) {
  const slug = String(form.get("slug") || "");
  const t = slug ? tenantBySlug(slug) : byOrgCode(String(form.get("code") || ""));
  if (!t) redirect("/start?e=code&code=" + encodeURIComponent(String(form.get("code") || "").slice(0, 12)));
  (await cookies()).set(ORG_COOKIE, t.slug, orgCookieOpts);
  revalidatePath("/", "layout"); // brand and menu belong to the community just picked
  redirect("/");
}
