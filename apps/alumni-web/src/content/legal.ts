import { readFileSync } from "node:fs";
import { join } from "node:path";

// Same text as alumni/terms.html and alumni/privacy.html in the current system.
const read = (n: string) => readFileSync(join(process.cwd(), "src/content", n + ".html"), "utf8");
export const legalHtml = (n: "terms" | "privacy", orgName: string) =>
  read(n).replace("{ORG}", " ของ" + orgName.replace(/[<>&"]/g, ""));
