// Opening a personal invite link: remember the community and the link, then go to sign-up.
// The link only takes effect once the person signs in and types the member ID it was made for.
import { NextResponse, type NextRequest } from "next/server";
import { tenantBySlug } from "@/config/registry";
import { ORG_COOKIE, orgCookieOpts } from "@/lib/tenant";
import { INVITE_COOKIE, readLink } from "@/server/invite-link";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const l = readLink(token);
  // Relative redirect, so the visitor stays on the host the cookies are set for
  // (behind a proxy, nextUrl can carry the upstream host).
  const to = l && tenantBySlug(l.tid) ? "/join" : "/start?e=link";
  const res = new NextResponse(null, { status: 303, headers: { location: to } });
  if (l && tenantBySlug(l.tid)) {
    res.cookies.set(ORG_COOKIE, l.tid, orgCookieOpts);
    res.cookies.set(INVITE_COOKIE, token, { ...orgCookieOpts, maxAge: 60 * 60 * 24 * 30 });
  }
  return res;
}
