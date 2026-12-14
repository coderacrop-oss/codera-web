// Small helpers shared by pages that draw member cards the way the prototype does.
import type { TenantConfig } from "../config/schema";
import { allTerms } from "../config/terms";
import type { Tx } from "../lib/db";

export const hasRooms = (cfg: TenantConfig) => cfg.orgLevels.some((l) => l.key === "room");
export const roomOf = (extra: unknown) => Number((extra as Record<string, unknown> | null)?.room) || null;
/** "รุ่น 52 · ห้อง 3", or just "รุ่น 52" when the tenant has no rooms. */
export function unitLabel(cfg: TenantConfig, gen: number | null | undefined, room?: number | null) {
  const w = allTerms(cfg);
  if (!gen) return "";
  return hasRooms(cfg) && room ? `${w.cohort} ${gen} · ${w.room} ${room}` : `${w.cohort} ${gen}`;
}
/** Active members in the tenant, for the sign-in page's "N people are here" line. */
export const activeCount = (tx: Tx, tid: string) => tx.member.count({ where: { tenantId: tid, status: "ACTIVE", deletedAt: null } });
