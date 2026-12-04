import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/server/auth";
import { safeNext } from "@/server/rules";

// Google → Supabase → here with ?code=. Swap the code for a session cookie, then continue.
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/login?e=1", url.origin));
}
