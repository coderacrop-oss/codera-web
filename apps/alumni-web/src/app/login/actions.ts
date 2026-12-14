"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { TEST_COOKIE, testAuthOn } from "@/server/auth";
import { clean, safeNext } from "@/server/rules";

/** Test sign-in (only when test auth is on, see testAuthOn). */
export async function testSignIn(form: FormData) {
  if (!testAuthOn()) throw new Error("test sign-in is off");
  const email = clean(form.get("email"), 120).toLowerCase();
  const sub = clean(form.get("sub"), 60) || email;
  (await cookies()).set(TEST_COOKIE, JSON.stringify({ sub, email, name: clean(form.get("name"), 80) }), { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(safeNext(form.get("next")));
}
