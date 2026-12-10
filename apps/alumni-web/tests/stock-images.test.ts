import { describe, expect, it } from "vitest";
import { publicUrl } from "../src/server/storage";

describe("stock image keys", () => {
  it("serves stock/ keys from the app's own images", () => {
    expect(publicUrl("stock/demo/biz-1.jpg")).toBe("/img/demo/biz-1.jpg");
    expect(publicUrl("stock/a b?.jpg")).toBe("/img/ab.jpg");
  });
  it("leaves uploaded keys alone", () => {
    expect(publicUrl("t/abc.jpg")).toMatch(/avatars\/t\/abc\.jpg$/);
    expect(publicUrl(null)).toBeNull();
  });
});
