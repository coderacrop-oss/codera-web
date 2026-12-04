"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { getCtx, requireMember } from "@/server/context";
import { deleteAccount, savePrivacy } from "@/server/members";
import { clean, CONTACT_KINDS } from "@/server/rules";
import { remove } from "@/server/storage";
import { supabaseServer, TEST_COOKIE, testAuthOn } from "@/server/auth";

const ipOf = async () => ((await headers()).get("x-forwarded-for") || "").split(",")[0].trim() || null;

export async function savePrivacyAction(form: FormData) {
  const c = await requireMember("/settings/privacy");
  const g = (k: string) => String(form.get(k) ?? "");
  const ip = await ipOf();
  await withTenant(c.tid, (tx) => savePrivacy(tx, c.tid, c.member, c.user.id, {
    listed: form.get("listed") === "on",
    vis: { about: g("v_about"), jobs: g("v_jobs"), biz: g("v_biz") },
    contactVis: Object.fromEntries(CONTACT_KINDS.map((k) => [k, g("cv_" + k)])),
    news: form.get("news") === "on", newsLine: form.get("newsLine") === "on",
  }, ip));
  redirect("/settings/privacy?saved=1");
}

export type DeleteState = { error?: string };
/** PDPA erasure. Works for pending members too, and before terms are accepted. */
export async function deleteAccountAction(_p: DeleteState, form: FormData): Promise<DeleteState> {
  const c = await getCtx();
  if (!c.auth || !c.user) redirect("/login");
  if (clean(form.get("confirm"), 20) !== "ลบบัญชี") return { error: "พิมพ์คำว่า ลบบัญชี เพื่อยืนยัน" };
  if ((await withTenant(c.tid, (tx) => tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } })))?.status === "SUSPENDED_READONLY")
    return { error: "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว" };
  const r = await withTenant(c.tid, (tx) => deleteAccount(tx, c.tid, c.user!.id, c.member, c.roles));
  if ("error" in r) return { error: r.error };
  await remove("avatars", r.files);
  if (testAuthOn()) (await cookies()).delete(TEST_COOKIE);
  else await (await supabaseServer()).auth.signOut();
  redirect("/?deleted=1");
}
