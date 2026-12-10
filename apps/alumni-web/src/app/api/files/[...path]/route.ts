import { readLocal } from "@/server/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

/** Local storage only (dev and tests). In production files come straight from Supabase Storage. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [bucket, ...rest] = (await params).path;
  const key = rest.join("/");
  const u = new URL(req.url);
  const bytes = await readLocal(bucket, key, u.searchParams.get("exp"), u.searchParams.get("sig"));
  if (!bytes) return new Response("not found", { status: 404 });
  const ext = key.split(".").pop() || "";
  return new Response(Buffer.from(bytes), { headers: { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": bucket === "avatars" ? "public, max-age=86400" : "private, no-store", "x-content-type-options": "nosniff" } });
}
