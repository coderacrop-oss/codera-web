// Roster for identity checks (stored only as sha256 of "<tenant>:<id>", hashed in the
// browser so raw IDs never reach the server) and the owner's member export.
import type { Tx } from "../lib/db";
import { newId } from "../lib/db";
import { clean } from "./rules";
import { memberGen } from "./members";

export const IMPORT_BATCH = 2000;

export async function importRoster(tx: Tx, tid: string, actorId: string, rows: { hash: string; gen: number | null }[], source: string) {
  const all = rows.slice(0, IMPORT_BATCH);
  const ok = all.filter((r) => /^[0-9a-f]{64}$/.test(String(r.hash)) && (r.gen === null || (Number.isInteger(r.gen) && r.gen >= 1 && r.gen <= 200)));
  const src = clean(source, 80) || "import";
  const before = await tx.rosterHash.count({ where: { tenantId: tid } });
  if (ok.length) await tx.rosterHash.createMany({ data: ok.map((r) => ({ tenantId: tid, hash: r.hash, gen: r.gen, source: src })), skipDuplicates: true });
  const total = await tx.rosterHash.count({ where: { tenantId: tid } });
  await tx.importJob.create({ data: { id: newId(), tenantId: tid, createdBy: actorId, fileKey: src, mapping: { kind: "rosterHash" }, status: "DONE", total: all.length, ok: ok.length, failed: all.length - ok.length, finishedAt: new Date() } });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "roster:import", target: "roster", diff: { total: all.length, ok: ok.length, new: total - before } } });
  return { ok: ok.length, skipped: all.length - ok.length, added: total - before, total };
}

export async function rosterStats(tx: Tx, tid: string) {
  const [byGen, jobs, total] = await Promise.all([
    tx.rosterHash.groupBy({ by: ["gen"], where: { tenantId: tid }, _count: { _all: true }, orderBy: { gen: "asc" } }),
    tx.importJob.findMany({ where: { tenantId: tid }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, fileKey: true, total: true, ok: true, failed: true, createdAt: true } }),
    tx.rosterHash.count({ where: { tenantId: tid } }),
  ]);
  return { total, byGen: byGen.map((g) => ({ gen: g.gen, n: g._count._all })), jobs };
}

const COLS: [string, string][] = [["fn", "ชื่อ"], ["ln", "นามสกุล"], ["nick", "ชื่อเล่น"], ["gen", "รุ่น"], ["sid", "รหัส"], ["headline", "ตำแหน่ง"], ["city", "จังหวัด"], ["email", "อีเมล"], ["status", "สถานะ"], ["joined", "สมัครเมื่อ"]];
const q = (v: unknown) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"' : s; };

/** CSV with a BOM so Excel opens Thai correctly. Cells starting with = + - @ are quoted to stop formula injection. */
export async function exportCsv(tx: Tx, tid: string, actorId: string, gen: number | null, status: string) {
  const ms = await tx.member.findMany({
    where: { tenantId: tid, deletedAt: null, status: status ? (status as "ACTIVE") : { not: "ROSTER" }, ...(gen ? { extra: { path: ["gen"], equals: gen } } : {}) },
    select: { firstName: true, lastName: true, nickname: true, headline: true, city: true, status: true, extra: true, createdAt: true, user: { select: { email: true } } },
    orderBy: [{ firstName: "asc" }], take: 5000,
  });
  await tx.auditLog.create({ data: { id: newId(), tenantId: tid, actorId, action: "export", target: "members", diff: { rows: ms.length, gen, status } } });
  const rows = ms.map((m) => ({ fn: m.firstName, ln: m.lastName, nick: m.nickname, gen: memberGen(m), sid: (m.extra as Record<string, unknown>).sid, headline: m.headline, city: m.city,
    email: m.user?.email, status: m.status, joined: m.createdAt.toISOString().slice(0, 10) }));
  return { n: rows.length, csv: "﻿" + [COLS.map((c) => c[1]).join(","), ...rows.map((r) => COLS.map(([k]) => q((r as Record<string, unknown>)[k])).join(","))].join("\r\n") };
}
