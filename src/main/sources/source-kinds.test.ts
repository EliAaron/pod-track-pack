import { describe, expect, it } from "vitest";
import type { SourceKindId } from "@shared/sources/source-kinds";
import type { RecognizedLink, SourceKind } from "./source-kind";
import { SourceKinds } from "./source-kinds";

/** Makes a kind that knows the links its test accepts, and tells them back as it was given them. */
function createKind(id: SourceKindId, isOwnLink: (link: string) => boolean): SourceKind {
  const refuse = () => Promise.reject(new Error("Not part of this test."));
  return {
    id,
    recognize: (link): RecognizedLink | null =>
      isOwnLink(link) ? { kindId: id, link, isOfOneItem: false } : null,
    describe: refuse,
    listEpisodes: refuse,
    fetchSound: refuse,
    describeItem: refuse,
  };
}

const youtubeKind = createKind("youtube", (link) => link.startsWith("https://www.youtube.com/"));
const feedKind = createKind("podcastFeed", (link) => /^https?:\/\//.test(link));
const sourceKinds = new SourceKinds([youtubeKind, feedKind]);

describe("SourceKinds", () => {
  it("returns what the first kind that knows a link makes of it", () => {
    expect(sourceKinds.recognize("https://www.youtube.com/@Shomersaf")?.kindId).toBe("youtube");
    expect(sourceKinds.recognize("https://feeds.megaphone.fm/israelupdate")?.kindId).toBe(
      "podcastFeed",
    );
  });

  it("returns null for a link that no kind knows", () => {
    expect(sourceKinds.recognize("not a link")).toBeNull();
    expect(sourceKinds.recognize("")).toBeNull();
    expect(sourceKinds.recognize("mailto:someone@example.com")).toBeNull();
  });

  it("trims a pasted link", () => {
    expect(sourceKinds.recognize("  https://www.youtube.com/@Shomersaf\n")?.link).toBe(
      "https://www.youtube.com/@Shomersaf",
    );
  });

  it("completes an address pasted without its start", () => {
    expect(sourceKinds.recognize("www.youtube.com/@Shomersaf")).toEqual({
      kindId: "youtube",
      link: "https://www.youtube.com/@Shomersaf",
      isOfOneItem: false,
    });
    expect(sourceKinds.recognize("feeds.megaphone.fm/israelupdate?x=1")?.link).toBe(
      "https://feeds.megaphone.fm/israelupdate?x=1",
    );
    expect(sourceKinds.recognize("feeds.example.com:8080/show")?.link).toBe(
      "https://feeds.example.com:8080/show",
    );
  });

  it("leaves an address that has its start as it is", () => {
    expect(sourceKinds.recognize("http://feeds.example.com/show.xml")?.link).toBe(
      "http://feeds.example.com/show.xml",
    );
  });

  it("gives a kind by its id, and fails for an id that it has no kind of", () => {
    expect(sourceKinds.get("youtube")).toBe(youtubeKind);
    expect(sourceKinds.get("podcastFeed")).toBe(feedKind);
    expect(() => sourceKinds.get("applePodcasts")).toThrow(
      'Unknown kind of source "applePodcasts".',
    );
  });
});
