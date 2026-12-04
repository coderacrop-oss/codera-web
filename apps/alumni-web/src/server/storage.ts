// Files: profile and business photos (public bucket "avatars"), payment slips and receipts
// (private buckets "slips", "receipts"). Same buckets and keys as the current system.
//
// Production: Supabase Storage of the data project (STORAGE_URL + STORAGE_SERVICE_KEY).
// Local dev and tests: a folder (STORAGE_DIR, default .local-files) served by /api/files with
// signed links for the private buckets.
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";

export type Bucket = "avatars" | "slips" | "receipts";
const REMOTE = process.env.STORAGE_URL || "";
const KEY = process.env.STORAGE_SERVICE_KEY || "";
const DIR = process.env.STORAGE_DIR || ".local-files";
const remote = () => !!(REMOTE && KEY);
const SIGN = () => process.env.FILE_SIGNING_KEY || KEY || "local-dev-only";

function localPath(bucket: Bucket, key: string) {
  const p = normalize(join(/*turbopackIgnore: true*/ process.cwd(), DIR, bucket, key));
  if (!p.startsWith(normalize(join(/*turbopackIgnore: true*/ process.cwd(), DIR, bucket)) + "/")) throw new Error("bad key");
  return p;
}

export async function put(bucket: Bucket, key: string, bytes: Uint8Array, type: string) {
  if (remote()) {
    const r = await fetch(`${REMOTE}/storage/v1/object/${bucket}/${key}`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": type, "x-upsert": "false" }, body: Buffer.from(bytes) });
    if (!r.ok) throw new Error(`upload failed ${r.status}`);
    return;
  }
  const p = localPath(bucket, key);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, bytes);
}

export async function remove(bucket: Bucket, keys: string[]) {
  keys = keys.filter((k) => !k.startsWith(STOCK));
  if (!keys.length) return;
  if (remote()) {
    await fetch(`${REMOTE}/storage/v1/object/${bucket}`, { method: "DELETE", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ prefixes: keys }) }).catch(() => {});
    return;
  }
  for (const k of keys) await rm(localPath(bucket, k), { force: true });
}

/** Keys under "stock/" are images shipped with the app (public/img), used by demo data. */
const STOCK = "stock/";
export const publicUrl = (key: string | null | undefined) =>
  !key ? null : key.startsWith(STOCK) ? `/img/${key.slice(STOCK.length).replace(/[^a-z0-9/._-]/gi, "")}` : remote() ? `${REMOTE}/storage/v1/object/public/avatars/${key}` : `/api/files/avatars/${key}`;

const sig = (bucket: string, key: string, exp: number) => createHmac("sha256", SIGN()).update(`${bucket}/${key}:${exp}`).digest("hex").slice(0, 32);

/** A short-lived link to a private file. */
export async function signedUrl(bucket: Bucket, key: string, seconds = 600): Promise<string | null> {
  if (remote()) {
    const r = await fetch(`${REMOTE}/storage/v1/object/sign/${bucket}/${key}`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: seconds }) });
    if (!r.ok) return null;
    const j = (await r.json()) as { signedURL?: string };
    return j.signedURL ? `${REMOTE}/storage/v1${j.signedURL}` : null;
  }
  const exp = Math.floor(Date.now() / 1000) + seconds;
  return `/api/files/${bucket}/${key}?exp=${exp}&sig=${sig(bucket, key, exp)}`;
}

/** Local mode only: read a file for /api/files after checking the signature of private buckets. */
export async function readLocal(bucket: string, key: string, exp?: string | null, s?: string | null): Promise<Uint8Array | null> {
  if (remote() || !["avatars", "slips", "receipts"].includes(bucket)) return null;
  if (bucket !== "avatars") {
    const e = Number(exp);
    if (!e || e < Date.now() / 1000 || !s) return null;
    const want = Buffer.from(sig(bucket, key, e)), got = Buffer.from(String(s));
    if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  }
  try { return await readFile(localPath(bucket as Bucket, key)); } catch { return null; }
}

/** Check an image by its magic bytes (never by its name). JPG, PNG or WebP up to 5 MB. */
export function imageType(b: Uint8Array): { ext: string; type: string } | string {
  if (b.length < 100) return "ไฟล์รูปไม่ถูกต้อง";
  if (b.length > 5 * 1024 * 1024) return "รูปใหญ่เกิน 5 MB";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: "webp", type: "image/webp" };
  return "รองรับเฉพาะรูป JPG PNG หรือ WebP";
}

/** Read an uploaded File from a form, or null when none was chosen. */
export async function fileBytes(v: FormDataEntryValue | null): Promise<Uint8Array | null> {
  if (!v || typeof v === "string" || v.size === 0) return null;
  return new Uint8Array(await v.arrayBuffer());
}
