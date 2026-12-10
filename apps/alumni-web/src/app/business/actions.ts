"use server";
import { redirect } from "next/navigation";
import { newId, withTenant } from "@/lib/db";
import { requireMember } from "@/server/context";
import { deleteBusiness, saveBusiness, setBusinessImage, teamAdd, teamAnswer, teamRemove } from "@/server/business";
import { clean } from "@/server/rules";
import { fileBytes, imageType, put, remove } from "@/server/storage";

const back = (path: string, q: Record<string, string>): never => redirect(path + "?" + new URLSearchParams(q));
const readonly = async (tid: string) => (await withTenant(tid, (tx) => tx.tenant.findUnique({ where: { id: tid }, select: { status: true } })))?.status === "SUSPENDED_READONLY";
const RO = "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว";

export async function saveBusinessAction(form: FormData) {
  const c = await requireMember("/business/mine");
  if (await readonly(c.tid)) back("/business/mine", { e: RO });
  const g = (k: string) => String(form.get(k) ?? "");
  const r = await withTenant(c.tid, (tx) => saveBusiness(tx, c.tid, c.member.id, {
    id: g("id") || undefined, name: g("name"), category: g("category"), detail: g("detail"), phone: g("phone"), website: g("website"), lineOa: g("lineOa"), visibility: g("visibility"), ownerRole: g("ownerRole"),
  }));
  if ("error" in r) back("/business/mine", { e: r.error });
  back("/business/mine", { ok: "บันทึกธุรกิจแล้ว" });
}

export async function deleteBusinessAction(form: FormData) {
  const c = await requireMember("/business/mine");
  if (await readonly(c.tid)) back("/business/mine", { e: RO });
  const keys = await withTenant(c.tid, (tx) => deleteBusiness(tx, c.tid, c.member.id, clean(form.get("id"), 40)));
  await remove("avatars", keys);
  back("/business/mine", { ok: "ลบธุรกิจแล้ว" });
}

export async function businessImageAction(form: FormData) {
  const c = await requireMember("/business/mine");
  if (await readonly(c.tid)) back("/business/mine", { e: RO });
  const bizId = clean(form.get("id"), 40), slot = Number(form.get("slot")) || 0;
  const b = await fileBytes(form.get("photo"));
  if (!b) back("/business/mine", { e: "เลือกรูปก่อน" });
  const t = imageType(b!);
  if (typeof t === "string") back("/business/mine", { e: t });
  const { ext, type } = t as { ext: string; type: string };
  const key = `${c.tid}/biz-${bizId}-${newId().slice(0, 8)}.${ext}`;
  await put("avatars", key, b!, type);
  const r = await withTenant(c.tid, (tx) => setBusinessImage(tx, c.tid, c.member.id, bizId, slot, key));
  if ("error" in r) { await remove("avatars", [key]); back("/business/mine", { e: r.error }); }
  else await remove("avatars", r.old);
  back("/business/mine", { ok: "อัปโหลดรูปแล้ว" });
}

export async function teamAddAction(form: FormData) {
  const c = await requireMember("/business/mine");
  if (await readonly(c.tid)) back("/business/mine", { e: RO });
  const err = await withTenant(c.tid, (tx) => teamAdd(tx, c.tid, c.member.id, clean(form.get("id"), 40), clean(form.get("memberId"), 40), String(form.get("role") ?? "")));
  back("/business/mine", err ? { e: err } : { ok: "ส่งคำเชิญแล้ว รออีกฝ่ายยืนยัน" });
}

export async function teamRemoveAction(form: FormData) {
  const c = await requireMember("/business/mine");
  const to = String(form.get("back") || "/business/mine") === "/business" ? "/business" : "/business/mine";
  const err = await withTenant(c.tid, (tx) => teamRemove(tx, c.tid, c.member.id, clean(form.get("teamId"), 40)));
  back(to, err ? { e: err } : { ok: "นำออกจากทีมแล้ว" });
}

export async function teamAnswerAction(form: FormData) {
  const c = await requireMember("/business");
  const ok = form.get("ok") === "1";
  const err = await withTenant(c.tid, (tx) => teamAnswer(tx, c.tid, c.member.id, clean(form.get("teamId"), 40), ok));
  back("/business", err ? { e: err } : { ok: ok ? "ยืนยันแล้ว ธุรกิจนี้จะแสดงในโปรไฟล์ของคุณ" : "ปฏิเสธคำเชิญแล้ว" });
}
