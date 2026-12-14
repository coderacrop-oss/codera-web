import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { signedUrl } from "@/server/storage";

export const dynamic = "force-dynamic";

/** Owners only: a 10-minute link to a payment slip in the private bucket. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCtx();
  if (!c.user || !c.owner || c.user.status !== "ACTIVE" || !c.termsOk) return new Response("forbidden", { status: 403 });
  const p = await withTenant(c.tid, (tx) => tx.payment.findFirst({ where: { tenantId: c.tid, pledgeId: id, slipKey: { not: null } }, select: { slipKey: true } }));
  const url = p?.slipKey ? await signedUrl("slips", p.slipKey, 600) : null;
  return url ? new Response(null, { status: 303, headers: { location: url, "cache-control": "no-store" } }) : new Response("not found", { status: 404 });
}
