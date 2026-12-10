"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkExtra } from "@/config/fields";
import { newId, withTenant } from "@/lib/db";
import { fileBytes, imageType, put, remove } from "@/server/storage";
import { requireMember } from "@/server/context";
import { saveProfile } from "@/server/members";
import { clean, CONTACT_KINDS } from "@/server/rules";

export type SaveState = { errors?: Record<string, string>; values?: Record<string, string> };
import { EDU_ROWS, JOB_ROWS } from "@/server/members";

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
  const mon = /^\d{4}-(0[1-9]|1[0-2])$/;
  for (let i = 0; i < JOB_ROWS; i++) for (const k of ["start", "end"]) { const x = s(`job_${k}_${i}`); if (x && !mon.test(x)) errors[`job_${k}_${i}`] = "เลือกเดือนและปี"; }
  const jobs = Array.from({ length: JOB_ROWS }, (_, i) => ({ company: s(`job_company_${i}`), title: s(`job_title_${i}`), current: !s(`job_end_${i}`),
    industry: s(`job_ind_${i}`), start: s(`job_start_${i}`), end: s(`job_end_${i}`) }));
  const education = Array.from({ length: EDU_ROWS }, (_, i) => ({ inst: s(`edu_inst_${i}`), deg: s(`edu_deg_${i}`), end: s(`edu_end_${i}`) }));
  for (let i = 0; i < EDU_ROWS; i++) if (education[i].end.trim() && !/^\d{4}$/.test(education[i].end.trim())) errors[`edu_end_${i}`] = "ใส่ปีเป็นตัวเลข 4 หลัก เช่น 2565";
  if (Object.keys(errors).length) return { errors, values };
  await withTenant(c.tid, (tx) => saveProfile(tx, c.tid, c.member, c.user.id, {
    fn: s("fn"), ln: s("ln"), nick: s("nick"), headline: s("headline"), city: s("city"), about: s("about"), jobs,
    contacts: Object.fromEntries(CONTACT_KINDS.map((k) => [k, s("ct_" + k)])), extra: ext.ok ? ext.values : {}, education,
    room: c.cfg.orgLevels.some((l) => l.key === "room") ? Math.min(99, Math.max(0, Number(s("room")) || 0)) || null : undefined,
    expertise: form.getAll("exp").map(String).slice(0, 5),
  }));
  revalidatePath("/", "layout");
  redirect(`/m/${c.member.id}?saved=1`);
}

/** Upload or remove your profile photo. Checked by magic bytes; the old file is deleted. */
export async function avatarAction(_p: SaveState, form: FormData): Promise<SaveState> {
  const c = await requireMember("/profile/edit");
  const prev = c.member.avatarKey;
  let key: string | null = null;
  if (form.get("remove") !== "1") {
    const b = await fileBytes(form.get("photo"));
    if (!b) return { errors: { photo: "เลือกรูปก่อน" } };
    const t = imageType(b);
    if (typeof t === "string") return { errors: { photo: t } };
    key = `${c.tid}/${c.member.id}-${newId().slice(0, 8)}.${t.ext}`;
    await put("avatars", key, b, t.type);
  }
  await withTenant(c.tid, (tx) => tx.member.update({ where: { id: c.member.id }, data: { avatarKey: key } }));
  if (prev) await remove("avatars", [prev]);
  revalidatePath("/", "layout"); // the top bar shows the photo too
  redirect("/profile/edit?photo=1");
}
