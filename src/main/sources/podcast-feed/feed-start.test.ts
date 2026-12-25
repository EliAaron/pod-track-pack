import { describe, expect, it } from "vitest";
import { isFeedStart } from "./feed-start";

describe("isFeedStart", () => {
  it("knows a feed by its first element", () => {
    expect(isFeedStart('<rss version="2.0"><channel><title>Show</title>')).toBe(true);
    expect(isFeedStart("<rss>")).toBe(true);
  });

  it("looks past what may come before it", () => {
    const start = [
      '\uFEFF<?xml version="1.0" encoding="UTF-8"?>',
      '<?xml-stylesheet href="/style.xsl" type="text/xsl"?>',
      "<!-- generator: <b>some</b> program -->",
      '<rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">',
    ].join("\n");
    expect(isFeedStart(start)).toBe(true);
  });

  it("doesn't take another text for one", () => {
    expect(isFeedStart('<?xml version="1.0"?><note>An <rss> element</note>')).toBe(false);
    expect(isFeedStart("<rssfeeds>")).toBe(false);
    expect(isFeedStart("<!doctype html><html><body><rss></body></html>")).toBe(false);
    expect(isFeedStart("title,link\nrss,1")).toBe(false);
    expect(isFeedStart("")).toBe(false);
  });
});
