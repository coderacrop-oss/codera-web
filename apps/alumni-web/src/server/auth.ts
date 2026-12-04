// Who is signed in. Google sign-in runs through Supabase Auth (the same project the
// current system uses), with the session kept in cookies by @supabase/ssr.
//
// Test sign-in: when ALUMNI_TEST_AUTH=1 (see testAuthOn), a cookie "alumni-test-user"
// holding {"sub","email","name"} stands in for Google. Tests and local dev use it.
import { cookies } from "next/headers";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";

export type AuthUser = { sub: string; email: string; name: string; avatar: string };

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hegvgpqqtbzzgoiquryz.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ifwCZHnnt79VZxE1T6YuiA_T0ucgwRt";
export const TEST_COOKIE = "alumni-test-user";

// Never on a real deployment: a production build only accepts it against the local in-process database.
export const testAuthOn = () =>
  process.env.ALUMNI_TEST_AUTH === "1" && (process.env.NODE_ENV !== "production" || (process.env.DATABASE_URL || "").startsWith("pglite:"));

export async function supabaseServer() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => { try { for (const c of list) jar.set(c.name, c.value, c.options); } catch { /* read-only in server components */ } },
    },
  });
}

export const currentUser = cache(async (): Promise<AuthUser | null> => {
  if (testAuthOn()) {
    const raw = (await cookies()).get(TEST_COOKIE)?.value;
    if (raw) {
      try {
        const u = JSON.parse(raw);
        if (typeof u.sub === "string" && typeof u.email === "string") return { sub: "test:" + u.sub, email: u.email.toLowerCase(), name: String(u.name || ""), avatar: "" };
      } catch { /* fall through */ }
    }
    return null;
  }
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u?.email) return null;
  const md = u.user_metadata || {};
  return { sub: u.id, email: u.email.toLowerCase(), name: md.full_name || md.name || "", avatar: md.avatar_url || "" };
});
