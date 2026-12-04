"use server";
import { redirect } from "next/navigation";
import { checkExtra } from "@/config/fields";
import { withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { saveProfile } from "@/server/members";
import { clean, CONTACT_KINDS } from "@/server/rules";

export type SaveState = { errors?: Record<string, string>; values?: Record<string, string> };
import { JOB_ROWS } from "@/server/members";

/** Saves your own profile. Custom fields go through the tenant's zod rules, same as the form shows. */
export async function saveProfileAction(_prev: SaveState, form: FormData): Promise<SaveState> {
  const c = await requireMember("/profile/edit");
  const s = (k: string) => String(form.get(k) ?? "");
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") values[k] = v;
  const errors: Record<string, string> = {};
  if (!clean(s("fn"), 60)) errors.fn = "กรอกชื่อ";
  if (!clean(s("ln"), 60)) errors.ln = "กรอกนามสกุล";
  const raw: Record<string, string> = {};
  for (const f of c.cfg.fields) raw[f.key] = s("x_" + f.key);
  const ext = checkExtra(c.cfg, raw);
  if (!ext.ok) for (const [k, m] of Object.entries(ext.errors)) errors["x_" + k] = m;
  const email = s("ct_email").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.ct_email = "อีเมลไม่ถูกต้อง";
  if (Object.keys(errors).length) return { errors, values };
  const jobs = Array.from({ length: JOB_ROWS }, (_, i) => ({ company: s(`job_company_${i}`), title: s(`job_title_${i}`), current: form.get(`job_current_${i}`) === "on" }));
  await withTenant(c.tid, (tx) => saveProfile(tx, c.tid, c.member, c.user.id, {
    fn: s("fn"), ln: s("ln"), nick: s("nick"), headline: s("headline"), city: s("city"), about: s("about"), jobs,
    contacts: Object.fromEntries(CONTACT_KINDS.map((k) => [k, s("ct_" + k)])), extra: ext.ok ? ext.values : {},
  }));
  redirect(`/m/${c.member.id}?saved=1`);
}
