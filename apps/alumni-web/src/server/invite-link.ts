// Personal invite links: one link per person, bound to the hash of that person's member ID.
// The link is signed, not stored: "<tenant>.<first 24 hex of sha256(tenant:id)>.<cohort>.<expiry>.<mac>".
// Whoever opens it still has to type the matching ID, so a forwarded link is useless to anyone else,
// and the usual one-ID-one-account rule makes it single-use.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type InviteLink = { tid: string; h: string; gen: number | null; exp: number };
export const INVITE_COOKIE = "alumni-invite";
export const LINK_DAYS = [30, 90, 365] as const;

// INVITE_LINK_SECRET when set; otherwise derived from the database URL, which is already a server secret.
const secret = () => process.env.INVITE_LINK_SECRET || createHash("sha256").update("alumni-invite:" + (process.env.DATABASE_URL || "")).digest("hex");
const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url").slice(0, 22);

export function signLink(l: InviteLink): string {
  const body = `${l.tid}.${l.h}.${l.gen ?? 0}.${Math.floor(l.exp / 1000).toString(36)}`;
  return `${body}.${mac(body)}`;
}

export function readLink(token: string | null | undefined, now = Date.now()): InviteLink | null {
  const p = String(token || "").split(".");
  if (p.length !== 5) return null;
  const [tid, h, g, e, m] = p;
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/i.test(tid) || !/^[0-9a-f]{24}$/.test(h) || !/^\d{1,3}$/.test(g) || !/^[0-9a-z]{1,10}$/.test(e)) return null;
  const want = Buffer.from(mac(p.slice(0, 4).join("."))), got = Buffer.from(m);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const exp = parseInt(e, 36) * 1000;
  if (!(exp > now)) return null;
  return { tid, h, gen: Number(g) || null, exp };
}

/** Does this member ID belong to the link? */
export const linkMatches = (l: InviteLink, idHash: string) => idHash.slice(0, 24) === l.h;
