"use server";
import { checkExtra } from "@/config/fields";
import { currentTenant } from "@/lib/tenant";

export type SaveState = { ok?: boolean; errors?: Record<string, string>; values?: Record<string, string> };

/** Validates the tenant's custom profile fields on the server with the same rules as the form. */
export async function saveExtra(_prev: SaveState, form: FormData): Promise<SaveState> {
  const t = await currentTenant();
  const raw: Record<string, string> = {};
  for (const f of t.fields) raw[f.key] = String(form.get(f.key) ?? "");
  const r = checkExtra(t, raw);
  if (!r.ok) return { errors: r.errors, values: raw };
  // Saving to Member.extra waits for sign-in in this app (next step); validation is live now.
  return { ok: true, values: raw };
}
