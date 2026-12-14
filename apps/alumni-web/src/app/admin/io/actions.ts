"use server";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { newId } from "@/lib/db";
import { importRoster } from "@/server/roster";
import { LINK_DAYS, signLink } from "@/server/invite-link";

export type ImportResult = { error?: string; ok?: number; skipped?: number; added?: number; total?: number };

/** Receives hashes only. The browser hashes "<tenant>:<id>" before sending. */
export async function importRosterAction(rows: { hash: string; gen: number | null }[], source: string): Promise<ImportResult> {
  const c = await requireAdmin("/admin/io");
  if (!c.owner || !c.cfg.features.excelImport) return { error: "เฉพาะผู้ดูแลสูงสุด" };
  if (!Array.isArray(rows) || !rows.length) return { error: "ไม่พบคอลัมน์รหัสในไฟล์" };
  const t = await withTenant(c.tid, (tx) => tx.tenant.findUnique({ where: { id: c.tid }, select: { status: true } }));
  if (t?.status === "SUSPENDED_READONLY") return { error: "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว" };
  return withTenant(c.tid, (tx) => importRoster(tx, c.tid, c.user.id, rows, source));
}

/** Personal links, one per member ID. Receives hashes only, like the import; returns the link tokens in the same order. */
export async function makeLinksAction(rows: { hash: string; gen: number | null }[], days: number): Promise<{ error?: string; tokens?: string[] }> {
  const c = await requireAdmin("/admin/io");
  if (!c.owner) return { error: "เฉพาะผู้ดูแลสูงสุด" };
  if (!Array.isArray(rows) || !rows.length) return { error: "ไม่พบคอลัมน์รหัสในไฟล์" };
  if (rows.length > 5000) return { error: "ส่งได้ครั้งละไม่เกิน 5,000 แถว" };
  if (rows.some((r) => !/^[0-9a-f]{64}$/.test(String(r.hash)) || (r.gen !== null && !(Number.isInteger(r.gen) && r.gen > 0 && r.gen < 1000)))) return { error: "ข้อมูลในไฟล์ไม่ถูกต้อง" };
  const d = (LINK_DAYS as readonly number[]).includes(days) ? days : 90;
  const exp = Date.now() + d * 86400_000;
  await withTenant(c.tid, (tx) => tx.auditLog.create({ data: { id: newId(), tenantId: c.tid, actorId: c.user.id, action: "invite_links", target: "tenant:" + c.tid, diff: { count: rows.length, days: d } } }));
  return { tokens: rows.map((r) => signLink({ tid: c.tid, h: r.hash.slice(0, 24), gen: r.gen, exp })) };
}
