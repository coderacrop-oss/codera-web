import { withTenant } from "@/lib/db";
import { getCtx } from "@/server/context";
import { myData } from "@/server/members";

export const dynamic = "force-dynamic";

/** PDPA right of access: everything about the signed-in user, as a JSON download. */
export async function GET() {
  const c = await getCtx();
  if (!c.auth || !c.user) return Response.json({ error: "ยังไม่ได้เข้าสู่ระบบ" }, { status: 401 });
  const data = await withTenant(c.tid, (tx) => myData(tx, c.tid, c.cfg.name.th, c.user!.id, c.member?.id ?? null));
  return new Response(JSON.stringify(data, null, 2), { headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "content-disposition": `attachment; filename="my-data-${c.cfg.slug}.json"` } });
}
