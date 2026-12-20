import { describe, expect, it } from "vitest";
import { PlainFailure } from "../../failures/plain-failure";
import {
  createLocator,
  getListsOfPlace,
  getPlaceOfChannel,
  getPlaceOfLink,
  getPlaceOfSource,
  type YoutubePlace,
} from "./youtube-places";

const CHANNEL_ID = "UC1rREwCkxnNerva93iAmrdQ";
const CHANNEL_LINK = "https://www.youtube.com/@Shomersaf";
const PLAYLIST_ID = "PLCFNV3bh97ooo1KMjlxcTzictTiN81kRI";
const PLAYLIST_LINK = `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`;

const CHANNEL_PLACE_BY_ID: YoutubePlace = {
  form: "channel",
  address: `https://www.youtube.com/channel/${CHANNEL_ID}`,
  channelId: CHANNEL_ID,
};
const CHANNEL_PLACE_BY_LINK: YoutubePlace = {
  form: "channel",
  address: CHANNEL_LINK,
  channelId: null,
};
const PLAYLIST_PLACE: YoutubePlace = {
  form: "playlist",
  address: PLAYLIST_LINK,
  playlistId: PLAYLIST_ID,
};

describe("the place of a link, a channel, and a source", () => {
  it("gives a link's place: a channel by its link, a playlist by its id", () => {
    expect(getPlaceOfLink({ form: "channel", link: CHANNEL_LINK })).toEqual(CHANNEL_PLACE_BY_LINK);
    expect(
      getPlaceOfLink({ form: "playlist", link: PLAYLIST_LINK, playlistId: PLAYLIST_ID }),
    ).toEqual(PLAYLIST_PLACE);
  });

  it("gives a channel's place by its id", () => {
    expect(getPlaceOfChannel(CHANNEL_ID)).toEqual(CHANNEL_PLACE_BY_ID);
  });

  it("keeps the ids with a source, and nothing while a channel's id is not known", () => {
    expect(createLocator(CHANNEL_PLACE_BY_ID)).toEqual({ channelId: CHANNEL_ID });
    expect(createLocator(PLAYLIST_PLACE)).toEqual({ playlistId: PLAYLIST_ID });
    expect(createLocator(CHANNEL_PLACE_BY_LINK)).toEqual({});
  });

  it("finds a source's place by what was kept with it, whatever its link says", () => {
    expect(getPlaceOfSource({ link: CHANNEL_LINK, locator: { channelId: CHANNEL_ID } })).toEqual(
      CHANNEL_PLACE_BY_ID,
    );
    expect(getPlaceOfSource({ link: PLAYLIST_LINK, locator: { playlistId: PLAYLIST_ID } })).toEqual(
      PLAYLIST_PLACE,
    );
  });

  it("finds a source's place by its link when nothing was kept with it", () => {
    expect(getPlaceOfSource({ link: `${CHANNEL_LINK}/videos`, locator: {} })).toEqual(
      CHANNEL_PLACE_BY_LINK,
    );
    expect(getPlaceOfSource({ link: PLAYLIST_LINK, locator: {} })).toEqual(PLAYLIST_PLACE);
  });

  it("fails plainly for a source whose link is of a video or is not YouTube's", () => {
    const failure = new PlainFailure("This source's link is not of a YouTube channel or playlist.");

    expect(() =>
      getPlaceOfSource({ link: "https://www.youtube.com/watch?v=o2IxgkQ2HzE", locator: {} }),
    ).toThrow(failure);
    expect(() => getPlaceOfSource({ link: "https://example.com/feed", locator: {} })).toThrow(
      failure,
    );
  });
});

describe("getListsOfPlace", () => {
  it("lists a channel's videos and finished live broadcasts by default", () => {
    expect(getListsOfPlace(CHANNEL_PLACE_BY_ID, {})).toEqual([
      {
        address: `https://www.youtube.com/channel/${CHANNEL_ID}/videos`,
        noun: "channel",
        entryForm: "regular",
        isInOwnOrder: false,
        endedStateKey: "videosEnded",
        exactTimesFeedLink:
          "https://www.youtube.com/feeds/videos.xml?playlist_id=UULF1rREwCkxnNerva93iAmrdQ",
      },
      {
        address: `https://www.youtube.com/channel/${CHANNEL_ID}/streams`,
        noun: "channel",
        entryForm: "liveBroadcast",
        isInOwnOrder: false,
        endedStateKey: "streamsEnded",
        exactTimesFeedLink:
          "https://www.youtube.com/feeds/videos.xml?playlist_id=UULV1rREwCkxnNerva93iAmrdQ",
      },
    ]);
  });

  it("lists the tabs that the source's options say", () => {
    const tabsOf = (options: Record<string, boolean>) =>
      getListsOfPlace(CHANNEL_PLACE_BY_ID, options).map((list) => list.endedStateKey);

    expect(tabsOf({ shorts: true })).toEqual(["videosEnded", "streamsEnded", "shortsEnded"]);
    expect(tabsOf({ liveBroadcasts: false })).toEqual(["videosEnded"]);
    expect(tabsOf({ liveBroadcasts: false, shorts: true })).toEqual(["videosEnded", "shortsEnded"]);
  });

  it("gives the Shorts tab its own feed of exact times", () => {
    const shortsList = getListsOfPlace(CHANNEL_PLACE_BY_ID, { shorts: true }).at(-1);

    expect(shortsList).toMatchObject({
      address: `https://www.youtube.com/channel/${CHANNEL_ID}/shorts`,
      entryForm: "short",
      exactTimesFeedLink:
        "https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH1rREwCkxnNerva93iAmrdQ",
    });
  });

  it("knows no feed of exact times while the channel's id is not known", () => {
    expect(getListsOfPlace(CHANNEL_PLACE_BY_LINK, {})).toMatchObject([
      { address: `${CHANNEL_LINK}/videos`, exactTimesFeedLink: null },
      { address: `${CHANNEL_LINK}/streams`, exactTimesFeedLink: null },
    ]);
    expect(
      getListsOfPlace({ ...CHANNEL_PLACE_BY_ID, channelId: "an-id-of-another-form" }, {})[0]
        ?.exactTimesFeedLink,
    ).toBeNull();
  });

  it("lists a playlist as one list in its own order, whatever the options", () => {
    expect(getListsOfPlace(PLAYLIST_PLACE, { shorts: true })).toEqual([
      {
        address: PLAYLIST_LINK,
        noun: "playlist",
        entryForm: null,
        isInOwnOrder: true,
        endedStateKey: "playlistEnded",
        exactTimesFeedLink: `https://www.youtube.com/feeds/videos.xml?playlist_id=${PLAYLIST_ID}`,
      },
    ]);
  });
});
