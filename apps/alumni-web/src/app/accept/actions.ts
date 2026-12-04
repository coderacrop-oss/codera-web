"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { safeNext, TERMS_VER } from "@/server/rules";
import { recordTerms } from "@/server/terms";

export type AcceptState = { error?: string };

export async function acceptTerms(_p: AcceptState, form: FormData): Promise<AcceptState> {
  const c = await getCtx();
  if (!c.auth || !c.user) redirect("/login");
  if (form.get("agree") !== "on") return { error: "ติ๊กยอมรับก่อน" };
  if (form.get("version") !== TERMS_VER) return { error: "เงื่อนไขมีฉบับใหม่ โหลดหน้าใหม่แล้วอ่านอีกครั้ง" };
  const ip = ((await headers()).get("x-forwarded-for") || "").split(",")[0].trim() || null;
  if (!c.termsOk) await withTenant(c.tid, (tx) => recordTerms(tx, c.tid, c.user!.id, ip, true));
  redirect(safeNext(form.get("next")));
}
