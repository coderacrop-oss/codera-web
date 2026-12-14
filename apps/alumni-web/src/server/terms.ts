import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import { TERMS_VER } from "./rules";

/** Evidence of consent: one row each for terms and privacy, with version, time and IP. */
export async function recordTerms(tx: Tx, tenantId: string, userId: string, ip: string | null, audit: boolean) {
  const at = new Date();
  await tx.consentRecord.createMany({ data: ["terms", "privacy"].map((kind) => ({ id: newId(), tenantId, userId, kind, version: TERMS_VER, granted: true, at, ip })) });
  if (audit) await tx.auditLog.create({ data: { id: newId(), tenantId, actorId: userId, actorKind: "user", action: "terms.accept", target: "user:" + userId, diff: { version: TERMS_VER } } });
}
