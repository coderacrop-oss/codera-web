import type { Metadata } from "next";
import { currentTenant } from "@/lib/tenant";
import { legalHtml } from "@/content/legal";

export const metadata: Metadata = { title: "เงื่อนไขการใช้งาน" };
export default async function Terms() {
  const t = await currentTenant();
  return <article className="legal card" dangerouslySetInnerHTML={{ __html: legalHtml("terms", t.name.th) }} />;
}
