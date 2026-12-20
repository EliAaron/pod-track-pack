import { describe, expect, it } from "vitest";
import {
  createChannelLinkById,
  createChannelTabLink,
  createPlaylistFeedLink,
  createPlaylistLink,
  createVideoOwnerLookupLink,
  createVideoPageLink,
  createVideoPageRequestLink,
  readYoutubeLink,
} from "./youtube-links";

const VIDEO_ID = "o2IxgkQ2HzE";
const VIDEO_LINK = {
  form: "video",
  link: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
  videoId: VIDEO_ID,
};
const PLAYLIST_ID = "PLCFNV3bh97ooo1KMjlxcTzictTiN81kRI";

describe("readYoutubeLink", () => {
  it("reads a channel's link by its handle", () => {
    expect(readYoutubeLink("https://www.youtube.com/@Shomersaf")).toEqual({
      form: "channel",
      link: "https://www.youtube.com/@Shomersaf",
    });
  });

  it("reads a channel's link without the tab and the values after it", () => {
    expect(readYoutubeLink("https://www.youtube.com/@C14news/videos")?.link).toBe(
      "https://www.youtube.com/@C14news",
    );
    expect(readYoutubeLink("https://m.youtube.com/@IsraelUpdate-/?si=AbCd#top")?.link).toBe(
      "https://www.youtube.com/@IsraelUpdate-",
    );
  });

  it("reads a channel's link by its id or by one of its older names", () => {
    expect(
      readYoutubeLink("https://www.youtube.com/channel/UC1rREwCkxnNerva93iAmrdQ/streams"),
    ).toEqual({
      form: "channel",
      link: "https://www.youtube.com/channel/UC1rREwCkxnNerva93iAmrdQ",
    });
    expect(readYoutubeLink("https://www.youtube.com/c/BenShapiro/videos")?.link).toBe(
      "https://www.youtube.com/c/BenShapiro",
    );
    expect(readYoutubeLink("http://youtube.com/user/jawed")?.link).toBe(
      "https://www.youtube.com/user/jawed",
    );
  });

  it("writes a Hebrew handle as people read it", () => {
    expect(
      readYoutubeLink("https://www.youtube.com/@%D7%A9%D7%95%D7%9E%D7%A8-%D7%A1%D7%A3")?.link,
    ).toBe("https://www.youtube.com/@שומר-סף");
  });

  it("reads a video's link in each of its forms", () => {
    const videoLinks = [
      `https://www.youtube.com/watch?v=${VIDEO_ID}`,
      `https://www.youtube.com/watch?t=42s&v=${VIDEO_ID}&si=AbCd`,
      `https://youtu.be/${VIDEO_ID}?si=AbCd`,
      `https://www.youtube.com/shorts/${VIDEO_ID}`,
      `https://www.youtube.com/live/${VIDEO_ID}?feature=share`,
      `https://www.youtube.com/embed/${VIDEO_ID}`,
      `https://music.youtube.com/watch?v=${VIDEO_ID}`,
    ];
    for (const link of videoLinks) {
      expect(readYoutubeLink(link)).toEqual(VIDEO_LINK);
    }
  });

  it("takes the link of a video played from a playlist as the video's", () => {
    expect(
      readYoutubeLink(`https://www.youtube.com/watch?v=${VIDEO_ID}&list=${PLAYLIST_ID}`),
    ).toEqual(VIDEO_LINK);
  });

  it("reads a playlist's link", () => {
    expect(readYoutubeLink(`https://www.youtube.com/playlist?list=${PLAYLIST_ID}&si=AbCd`)).toEqual(
      {
        form: "playlist",
        link: `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`,
        playlistId: PLAYLIST_ID,
      },
    );
  });

  it("returns null for other links", () => {
    const otherLinks = [
      "https://www.youtube.com/",
      "https://www.youtube.com/feed/subscriptions",
      "https://www.youtube.com/results?search_query=podcast",
      "https://www.youtube.com/watch",
      "https://www.youtube.com/watch?v=tooShort",
      "https://www.youtube.com/playlist?list=short",
      "https://youtu.be/",
      "https://vimeo.com/@Shomersaf",
      "youtube.com/@Shomersaf",
      "not a link",
    ];
    for (const link of otherLinks) {
      expect(readYoutubeLink(link)).toBeNull();
    }
  });
});

describe("the links made from ids", () => {
  it("makes a video's page link, and the address yt-dlp asks for the page by", () => {
    expect(createVideoPageLink(VIDEO_ID)).toBe("https://www.youtube.com/watch?v=o2IxgkQ2HzE");
    expect(createVideoPageRequestLink(VIDEO_ID)).toBe(
      "https://www.youtube.com/watch?v=o2IxgkQ2HzE&bpctr=9999999999&has_verified=1",
    );
  });

  it("makes a playlist's link and a channel's link by its id", () => {
    expect(createPlaylistLink(PLAYLIST_ID)).toBe(
      "https://www.youtube.com/playlist?list=PLCFNV3bh97ooo1KMjlxcTzictTiN81kRI",
    );
    expect(createChannelLinkById("UC1rREwCkxnNerva93iAmrdQ")).toBe(
      "https://www.youtube.com/channel/UC1rREwCkxnNerva93iAmrdQ",
    );
  });

  it("makes the link of a channel's tab", () => {
    expect(createChannelTabLink("https://www.youtube.com/@Shomersaf", "streams")).toBe(
      "https://www.youtube.com/@Shomersaf/streams",
    );
    expect(createChannelTabLink("https://www.youtube.com/@Shomersaf/", "videos")).toBe(
      "https://www.youtube.com/@Shomersaf/videos",
    );
  });

  it("makes the address of a playlist's feed", () => {
    expect(createPlaylistFeedLink("UULF1rREwCkxnNerva93iAmrdQ")).toBe(
      "https://www.youtube.com/feeds/videos.xml?playlist_id=UULF1rREwCkxnNerva93iAmrdQ",
    );
  });

  it("makes the address that tells which channel a video is of", () => {
    expect(createVideoOwnerLookupLink(VIDEO_ID)).toBe(
      "https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Do2IxgkQ2HzE&format=json",
    );
  });
});
