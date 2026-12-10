// Turns the tenant's `fields` list into a zod validator for Member.extra,
// so the server checks custom profile data with the same rules the form shows.
import { z } from "zod";
import type { Field, TenantConfig } from "./schema";

function one(f: Field): z.ZodTypeAny {
  const empty = (v: unknown) => (typeof v === "string" ? v.trim() : v) === "" || v == null;
  if (f.type === "number") {
    let n = z.coerce.number({ error: `${f.label} ต้องเป็นตัวเลข` });
    if (f.min !== undefined) n = n.min(f.min, `${f.label} ต้องไม่น้อยกว่า ${f.min}`);
    if (f.max !== undefined) n = n.max(f.max, `${f.label} ต้องไม่เกิน ${f.max}`);
    return z.preprocess((v) => (empty(v) ? undefined : v), f.required ? n : n.optional());
  }
  let s = z.string({ error: `กรอก ${f.label}` }).trim();
  s = s.max(f.maxLength ?? (f.type === "textarea" ? 2000 : 200), `${f.label} ยาวเกินไป`);
  if (f.required) s = s.min(1, `กรอก ${f.label}`);
  let out: z.ZodTypeAny = s;
  if (f.type === "select") out = s.refine((v) => f.options!.includes(v), `${f.label} ต้องเลือกจากตัวเลือกที่มี`);
  if (f.type === "date") out = s.regex(/^\d{4}-\d{2}-\d{2}$/, `${f.label} ต้องเป็นวันที่ YYYY-MM-DD`);
  if (f.type === "url") out = s.regex(/^https:\/\/[^\s/$.?#].[^\s]*$/i, `${f.label} ต้องเป็นลิงก์ที่ขึ้นต้นด้วย https://`);
  if (f.type === "phone") out = s.regex(/^[0-9+\-\s]{6,20}$/, `${f.label} ไม่ใช่เบอร์โทรที่ถูกต้อง`);
  // Optional fields: empty input means "not set".
  return f.required ? out : z.preprocess((v) => (empty(v) ? undefined : v), out.optional());
}

/** Validator for the custom part of a member profile. Unknown keys are dropped. */
export function extraSchema(cfg: Pick<TenantConfig, "fields">) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of cfg.fields) shape[f.key] = one(f);
  return z.object(shape).strip();
}

/** Validate raw form input; returns cleaned values or Thai error messages keyed by field. */
export function checkExtra(cfg: Pick<TenantConfig, "fields">, input: Record<string, unknown>) {
  const r = extraSchema(cfg).safeParse(input);
  if (r.success) return { ok: true as const, values: r.data as Record<string, unknown> };
  const errors: Record<string, string> = {};
  for (const i of r.error.issues) errors[String(i.path[0] ?? "_")] ??= i.message;
  return { ok: false as const, errors };
}

/** Fields a given viewer may see, by the field's visibility rule. */
export function visibleFields(cfg: Pick<TenantConfig, "fields">, rel: { self: boolean; sameCohort: boolean; signedIn: boolean }) {
  return cfg.fields.filter((f) =>
    rel.self || f.visibility === "public" || (rel.signedIn && f.visibility === "members") || (rel.signedIn && rel.sameCohort && f.visibility === "cohort"));
}
