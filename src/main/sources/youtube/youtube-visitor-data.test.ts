import { describe, expect, it } from "vitest";
import { readVisitorData } from "./youtube-visitor-data";

describe("readVisitorData", () => {
  it("reads the visitor token from a page's settings", () => {
    const page =
      '<script>ytcfg.set({"HL":"en","VISITOR_DATA":"CgtuSmZlSVNLZE5kTSj9nqHZBjIKCgJJTBIEGgAgOA%3D%3D","X":1});</script>';
    expect(readVisitorData(page)).toBe("CgtuSmZlSVNLZE5kTSj9nqHZBjIKCgJJTBIEGgAgOA%3D%3D");
  });

  it("takes spaces around the colon", () => {
    expect(readVisitorData('{"VISITOR_DATA" : "Cgt-abc_1="}')).toBe("Cgt-abc_1=");
  });

  it("returns null for a page without one, e.g. the network filter's block page", () => {
    expect(
      readVisitorData(
        '<html><script>window.location="https://m.safepage.neto.net.il/?a=block"</script></html>',
      ),
    ).toBeNull();
  });
});
