import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer, TEST_COOKIE, testAuthOn } from "@/server/auth";

export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/login", req.nextUrl.origin), 303);
  if (testAuthOn()) res.cookies.delete(TEST_COOKIE);
  else await (await supabaseServer()).auth.signOut();
  return res;
}
