"use server";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { importRoster } from "@/server/roster";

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
