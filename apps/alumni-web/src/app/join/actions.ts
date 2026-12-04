"use server";
import { cookies, headers } from "next/headers";
import { INVITE_COOKIE } from "@/server/invite-link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCtx } from "@/server/context";
import { join } from "@/server/signup";

export type JoinState = { error?: string; values?: Record<string, string> };

export async function joinAction(_p: JoinState, form: FormData): Promise<JoinState> {
  const c = await getCtx();
  if (!c.auth) redirect("/login?next=/join");
  const v = Object.fromEntries([...form.entries()].map(([k, x]) => [k, String(x)]));
  const ip = ((await headers()).get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const r = await join(c.cfg, c.tid, c.auth, {
    fn: v.fn, ln: v.ln, method: v.method === "leaderCode" ? "leaderCode" : "memberId", gen: Number(v.gen), sid: v.sid, code: v.code, link: v.link || undefined, accept: v.accept === "on",
  }, ip);
  if (!r.ok) return { error: r.error, values: v };
  if (v.link) (await cookies()).delete(INVITE_COOKIE);
  revalidatePath("/", "layout"); // the top bar appears once they are a member
  redirect(r.status === "ACTIVE" ? "/?welcome=1" : "/pending");
}
