import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { issueReceipt } from "@/server/donation";
import { signedUrl } from "@/server/storage";

export const dynamic = "force-dynamic";

/** Your own receipt, or any receipt for an owner. Builds the PDF if it was not made yet. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCtx();
  if (!c.user || c.user.status !== "ACTIVE" || !c.termsOk) return new Response("forbidden", { status: 403 });
  const key = await withTenant(c.tid, async (tx) => {
    const d = await tx.taxDocument.findFirst({ where: { tenantId: c.tid, pledgeId: id }, orderBy: { issuedAt: "desc" }, select: { pdfKey: true, number: true, type: true, pledge: { select: { memberId: true } } } });
    if (!d || (!c.owner && d.pledge.memberId !== c.member?.id)) return null;
    return d.pdfKey || (await issueReceipt(tx, c.cfg, c.tid, id, d.number, d.type));
  });
  if (!key) return new Response("ยังไม่ได้ออกใบเสร็จ", { status: 404 });
  const url = await signedUrl("receipts", key, 600);
  return url ? new Response(null, { status: 303, headers: { location: url, "cache-control": "no-store" } }) : new Response("not found", { status: 404 });
}
