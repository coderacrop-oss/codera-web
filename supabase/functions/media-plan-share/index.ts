// ลิงก์แชร์โพสต์เดียวจาก Media Plan (โปรเจกต์ dera-ai) · deploy แบบ verify_jwt=false (ใครมีลิงก์ก็เปิดได้)
// คนเปิดลิงก์ไม่ได้กุญแจแผน: ฟังก์ชันนี้ถอดรหัสฝั่งเซิร์ฟเวอร์ แล้วส่งออกเฉพาะโพสต์ที่ token ชี้ (ภาพ แคปชัน วันเวลา ช่องทาง)
//   GET ?t=<token>        → JSON ของโพสต์ (ไม่มีโน้ตทีม บทคลิป สถานะอนุมัติ หรือโพสต์อื่น)
//   GET ?t=<token>&f=<n>  → ไฟล์ลำดับ n ของโพสต์นั้น (ภาพ หรือคลิป) รองรับ Range ให้ Safari เล่นวิดีโอได้
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SITE = "https://coderasolutions.org/plan/data/";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Allow-Headers": "range", "Access-Control-Expose-Headers": "content-range, content-length, accept-ranges" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const keys = new Map<string, { key: CryptoKey; at: number }>();
const plans = new Map<string, { plan: any; at: number }>();
const TTL = 60_000;

async function keyOf(slug: string) {
  const c = keys.get(slug);
  if (c && Date.now() - c.at < TTL) return c.key;
  const { data } = await db.from("media_plan_keys").select("key_b64").eq("plan", slug).maybeSingle();
  if (!data?.key_b64) throw new Error("no key");
  const key = await crypto.subtle.importKey("raw", b64(data.key_b64), "AES-GCM", false, ["decrypt"]);
  keys.set(slug, { key, at: Date.now() });
  return key;
}
async function dec(slug: string, name: string) {
  const r = await fetch(SITE + encodeURIComponent(slug) + "/" + encodeURIComponent(name) + ".bin", { cache: "no-store" });
  if (!r.ok) throw new Error("fetch " + r.status);
  const buf = new Uint8Array(await r.arrayBuffer());
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, await keyOf(slug), buf.slice(12)));
}
async function planOf(slug: string) {
  const c = plans.get(slug);
  if (c && Date.now() - c.at < TTL) return c.plan;
  const plan = JSON.parse(new TextDecoder().decode(await dec(slug, "plan")));
  plans.set(slug, { plan, at: Date.now() });
  return plan;
}
const fileName = (p: string) => p.replace(/\//g, "_").replace(/\.[^.]+$/, "");
const mime = (p: string) => /\.mp4$/i.test(p) ? "video/mp4" : /\.png$/i.test(p) ? "image/png" : /\.webp$/i.test(p) ? "image/webp" : "image/jpeg";
const str = (v: unknown, n = 5000) => (v == null ? "" : String(v).slice(0, n));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const u = new URL(req.url);
  const t = u.searchParams.get("t") || "";
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return json({ error: "not found" }, 404);
  const { data: s } = await db.from("media_plan_shares").select("plan,month,post_id,revoked_at").eq("token", t).maybeSingle();
  if (!s || s.revoked_at) return json({ error: "not found" }, 404);
  try {
    const plan = await planOf(s.plan);
    const months = plan.months?.length ? plan.months : [plan];
    const m = months.find((x: any) => x.month === s.month);
    const p = m?.posts?.find((x: any) => x.id === s.post_id);
    if (!p) return json({ error: "not found" }, 404);
    const files: string[] = [...(p.images || []), ...(p.clip?.video ? [p.clip.video] : [])];
    const f = u.searchParams.get("f");
    if (f == null) {
      const pg = plan.page || {};
      return json({
        client: str(plan.client, 200),
        page: { name: str(pg.name, 200), handle: str(pg.handle, 200), line: str(pg.line, 200) },
        post: {
          id: str(p.id, 40), title: str(p.title, 300), date: str(p.date, 10), time: str(p.time, 10),
          format: str(p.format, 20), channels: Array.isArray(p.channels) ? p.channels.filter((c: unknown) => ["fb", "ig", "line"].includes(String(c))) : [],
          caption: str(p.caption, 10000),
          images: (p.images || []).length,
          video: p.clip?.video ? (p.images || []).length : null,
        },
      });
    }
    const i = Number(f);
    if (!Number.isInteger(i) || i < 0 || i >= files.length) return json({ error: "not found" }, 404);
    const bytes = await dec(s.plan, fileName(files[i]));
    const h: Record<string, string> = { ...CORS, "Content-Type": mime(files[i]), "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=300" };
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
    if (rg && (rg[1] || rg[2])) {
      const n = bytes.length;
      let a = rg[1] ? +rg[1] : n - +rg[2], b = rg[1] && rg[2] ? +rg[2] : n - 1;
      if (a < 0) a = 0; if (b >= n) b = n - 1;
      if (a > b) return new Response(null, { status: 416, headers: { ...h, "Content-Range": `bytes */${n}` } });
      return new Response(bytes.slice(a, b + 1), { status: 206, headers: { ...h, "Content-Range": `bytes ${a}-${b}/${n}`, "Content-Length": String(b - a + 1) } });
    }
    return new Response(bytes, { headers: { ...h, "Content-Length": String(bytes.length) } });
  } catch (e) {
    console.error(e);
    return json({ error: "unavailable" }, 502);
  }
});
