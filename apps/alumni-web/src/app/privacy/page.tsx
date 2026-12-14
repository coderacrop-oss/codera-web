import type { Metadata } from "next";
import { currentTenant } from "@/lib/tenant";
import { legalHtml } from "@/content/legal";

export const metadata: Metadata = { title: "นโยบายความเป็นส่วนตัว" };
export default async function Privacy() {
  const t = await currentTenant();
  return <article className="legal card" dangerouslySetInnerHTML={{ __html: legalHtml("privacy", t.name.th) }} />;
}
