import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { linkMatches, readLink, signLink } from "../src/server/invite-link";

const h = (s: string) => createHash("sha256").update(s).digest("hex");
const day = 86400_000;

describe("personal invite links", () => {
  const full = h("demo:DEMO30");
  const tok = signLink({ tid: "demo", h: full.slice(0, 24), gen: 30, exp: Date.now() + 30 * day });
  it("round-trips and binds to one member ID", () => {
    const l = readLink(tok)!;
    expect(l).toMatchObject({ tid: "demo", gen: 30 });
    expect(linkMatches(l, full)).toBe(true);
    expect(linkMatches(l, h("demo:DEMO31"))).toBe(false);
  });
  it("rejects a changed link", () => {
    expect(readLink(tok.replace("demo.", "cscu."))).toBeNull();
    expect(readLink(tok.replace(".30.", ".31."))).toBeNull();
    expect(readLink(tok.slice(0, -1) + (tok.endsWith("A") ? "B" : "A"))).toBeNull();
    expect(readLink("x")).toBeNull();
  });
  it("expires", () => {
    expect(readLink(tok, Date.now() + 31 * day)).toBeNull();
  });
});
