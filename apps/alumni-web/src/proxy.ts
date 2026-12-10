// Keeps the Supabase session cookie fresh on every page request (refreshes the access
// token when it is near expiry). Pages still check the user themselves.
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hegvgpqqtbzzgoiquryz.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ifwCZHnnt79VZxE1T6YuiA_T0ucgwRt";

export async function proxy(request: NextRequest) {
  // The root layout reads this to give /console its own frame (no community top bar).
  request.headers.set("x-path", request.nextUrl.pathname);
  if (process.env.ALUMNI_TEST_AUTH === "1") return NextResponse.next({ request });
  let res = NextResponse.next({ request });
  const sb = createServerClient(URL_, KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const c of list) request.cookies.set(c.name, c.value);
        res = NextResponse.next({ request });
        for (const c of list) res.cookies.set(c.name, c.value, c.options);
      },
    },
  });
  await sb.auth.getUser();
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|auth/callback|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
