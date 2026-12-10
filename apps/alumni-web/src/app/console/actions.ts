"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clean } from "@/server/rules";
import { setStatus, teamAdd, teamToggle } from "@/server/platform";
import { requireConsole } from "./guard";

const ERR: Record<string, string> = {
  "reason required": "ใส่เหตุผลก่อนปิดองค์กร", "bad status": "สถานะไม่ถูกต้อง", "bad email": "อีเมลไม่ถูกต้อง",
  exists: "มีอีเมลนี้ในทีมแล้ว", "not yourself": "ปิดบัญชีตัวเองไม่ได้", "owner only": "เฉพาะเจ้าของ Console",
};
const why = (e: unknown) => { const m = String((e as Error)?.message || "").match(/platform: ([a-z ]+)/); return (m && ERR[m[1]]) || "บันทึกไม่สำเร็จ ลองใหม่"; };

export async function statusAction(form: FormData) {
  const me = await requireConsole(true);
  const tid = clean(form.get("tid"), 40), status = clean(form.get("status"), 20), reason = clean(form.get("reason"), 200);
  let e = "";
  try { await setStatus(me.id, tid, status, reason); } catch (x) { e = why(x); }
  revalidatePath("/console", "layout");
  redirect(`/console/t/${encodeURIComponent(tid)}${e ? "?e=" + encodeURIComponent(e) : "?ok=1"}`);
}

export async function teamAddAction(form: FormData) {
  const me = await requireConsole(true);
  let e = "";
  try { await teamAdd(me.id, clean(form.get("email"), 120), clean(form.get("name"), 80), form.get("role") === "OWNER" ? "OWNER" : "DEVELOPER"); } catch (x) { e = why(x); }
  revalidatePath("/console/team");
  redirect("/console/team" + (e ? "?e=" + encodeURIComponent(e) : "?ok=1"));
}

export async function teamToggleAction(form: FormData) {
  const me = await requireConsole(true);
  let e = "";
  try { await teamToggle(me.id, clean(form.get("id"), 40), form.get("disable") === "1"); } catch (x) { e = why(x); }
  revalidatePath("/console/team");
  redirect("/console/team" + (e ? "?e=" + encodeURIComponent(e) : ""));
}
