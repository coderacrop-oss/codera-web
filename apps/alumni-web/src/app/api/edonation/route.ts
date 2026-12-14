import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { eDonationFile } from "@/server/edonation";

export const dynamic = "force-dynamic";

/** Owner only: tab-delimited .txt in the RD e-Donation upload layout. Carries tax IDs, so no cache and an audit row. */
export async function GET() {
  const c = await getCtx();
  if (!c.user || !c.owner || c.user.status !== "ACTIVE" || !c.termsOk || !c.cfg.features.donation) return new Response("forbidden", { status: 403 });
  const f = await withTenant(c.tid, (tx) => eDonationFile(tx, c.tid, c.user!.id));
  const d = new Date(Date.now() + 7 * 36e5), stamp = `${d.getUTCFullYear() + 543}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return new Response(f.bytes, { headers: { "content-type": "text/plain; charset=windows-874", "cache-control": "no-store", "content-disposition": `attachment; filename="edonation-${c.cfg.slug}-${stamp}.txt"` } });
}
