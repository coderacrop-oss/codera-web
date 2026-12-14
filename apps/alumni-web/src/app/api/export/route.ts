import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { exportCsv } from "@/server/roster";

export const dynamic = "force-dynamic";

/** Owner only: members as CSV for Excel. */
export async function GET(req: Request) {
  const c = await getCtx();
  if (!c.user || !c.owner || c.user.status !== "ACTIVE" || !c.termsOk || !c.cfg.features.excelExport) return new Response("forbidden", { status: 403 });
  const u = new URL(req.url);
  const r = await withTenant(c.tid, (tx) => exportCsv(tx, c.tid, c.user!.id, Number(u.searchParams.get("gen")) || null, String(u.searchParams.get("status") || "").replace(/[^A-Z]/g, "")));
  return new Response(r.csv, { headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store", "content-disposition": `attachment; filename="members-${c.cfg.slug}.csv"` } });
}
