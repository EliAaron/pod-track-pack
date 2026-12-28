import { describe, expect, it } from "vitest";
import { readKolelLink } from "./kolel-links";

describe("readKolelLink", () => {
  it("reads a channel's link by its number, in its tidy form", () => {
    const expected = {
      form: "channel",
      link: "https://www.kolel.org/channel/1519",
      channelId: "1519",
    };
    expect(readKolelLink("https://www.kolel.org/channel/1519")).toEqual(expected);
    expect(readKolelLink("http://kolel.org/channel/1519/?from=app#top")).toEqual(expected);
  });

  it("reads a channel's link by its name, also one with spaces", () => {
    expect(readKolelLink("https://www.kolel.org/channel/ravmeireliyahu")).toEqual({
      form: "namedChannel",
      link: "https://www.kolel.org/channel/ravmeireliyahu",
      channelName: "ravmeireliyahu",
    });
    expect(readKolelLink("https://www.kolel.org/channel/torah evry day")).toEqual({
      form: "namedChannel",
      link: "https://www.kolel.org/channel/torah%20evry%20day",
      channelName: "torah evry day",
    });
  });

  it("reads a video's link", () => {
    expect(readKolelLink("https://www.kolel.org/videos/746425?t=30")).toEqual({
      form: "video",
      link: "https://www.kolel.org/videos/746425",
      videoId: "746425",
    });
  });

  it("returns null for any other link", () => {
    expect(readKolelLink("https://www.kolel.org/")).toBeNull();
    expect(readKolelLink("https://www.kolel.org/channels")).toBeNull();
    expect(readKolelLink("https://www.kolel.org/videos/abc")).toBeNull();
    expect(readKolelLink("https://www.example.org/channel/1519")).toBeNull();
    expect(readKolelLink("not a link")).toBeNull();
  });
});
