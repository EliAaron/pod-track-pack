import { describe, expect, it } from "vitest";
import { createFeedEpisodeId, removeAddressQuery } from "./feed-episode-id";

const FEED_URL = "https://feeds.megaphone.fm/israelupdate/";
const MEDIA_URL = "https://traffic.megaphone.fm/BVDWV2893436443.mp3?updated=1766079840";

describe("createFeedEpisodeId", () => {
  it("takes a guid as it is", () => {
    const guid = "b2abfb70-fb0a-11f1-aea0-07c09ea0c889";
    expect(createFeedEpisodeId({ guid, mediaUrl: MEDIA_URL }, FEED_URL)).toBe(guid);
  });

  it("trims a guid", () => {
    expect(
      createFeedEpisodeId(
        { guid: "  https://example.com/?p=1234 \n", mediaUrl: MEDIA_URL },
        FEED_URL,
      ),
    ).toBe("https://example.com/?p=1234");
  });

  it("uses the sound file's address without its query when there is no guid", () => {
    const expectedId = "https://traffic.megaphone.fm/BVDWV2893436443.mp3";
    expect(createFeedEpisodeId({ guid: null, mediaUrl: MEDIA_URL }, FEED_URL)).toBe(expectedId);
    expect(createFeedEpisodeId({ guid: "  ", mediaUrl: MEDIA_URL }, FEED_URL)).toBe(expectedId);
  });

  it("puts the feed's host and path before a short guid", () => {
    expect(createFeedEpisodeId({ guid: "42", mediaUrl: MEDIA_URL }, FEED_URL)).toBe(
      "feeds.megaphone.fm/israelupdate#42",
    );
  });

  it("tells the same short guid of two feeds apart", () => {
    const entry = { guid: "0042", mediaUrl: MEDIA_URL };
    expect(createFeedEpisodeId(entry, "https://feeds.example.com/first")).not.toBe(
      createFeedEpisodeId(entry, "https://feeds.example.com/second"),
    );
  });

  it("takes a guid of 12 characters as it is, and one of 11 as short", () => {
    expect(createFeedEpisodeId({ guid: "123456789012", mediaUrl: MEDIA_URL }, FEED_URL)).toBe(
      "123456789012",
    );
    expect(createFeedEpisodeId({ guid: "12345678901", mediaUrl: MEDIA_URL }, FEED_URL)).toBe(
      "feeds.megaphone.fm/israelupdate#12345678901",
    );
  });

  it("uses a feed's address as it is when it can't be read as one", () => {
    expect(createFeedEpisodeId({ guid: "42", mediaUrl: MEDIA_URL }, "some feed")).toBe(
      "some feed#42",
    );
  });
});

describe("removeAddressQuery", () => {
  it("removes the query and the fragment", () => {
    expect(removeAddressQuery("https://example.com/a/file.mp3?x=1&y=2#t=30")).toBe(
      "https://example.com/a/file.mp3",
    );
    expect(removeAddressQuery("https://example.com/a/file.mp3#t=30")).toBe(
      "https://example.com/a/file.mp3",
    );
  });

  it("leaves an address without them as it is", () => {
    expect(removeAddressQuery("https://example.com/a/file.mp3")).toBe(
      "https://example.com/a/file.mp3",
    );
  });
});
