import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer, TEST_COOKIE, testAuthOn } from "@/server/auth";
import { safeNext } from "@/server/rules";

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const next = form?.get("next") ? safeNext(form.get("next")) : "/login";
  const res = NextResponse.redirect(new URL(next, req.nextUrl.origin), 303);
  if (testAuthOn()) res.cookies.delete(TEST_COOKIE);
  else await (await supabaseServer()).auth.signOut();
  return res;
}
