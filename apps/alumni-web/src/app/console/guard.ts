import { redirect } from "next/navigation";
import { consoleUser } from "@/server/platform";

/** Every console page and action calls this; /console itself shows the sign-in when it fails. */
export async function requireConsole(owner = false) {
  const { me } = await consoleUser();
  if (!me || (owner && me.role !== "OWNER")) redirect("/console");
  return me;
}
