import type { EpisodeForm } from "@shared/sources/listed-episode";
import { isSourceOptionOn, type SourceKindId } from "@shared/sources/source-kinds";
import { YOUTUBE_OPTION_IDS } from "@shared/sources/youtube-kind-description";
import { PlainFailure } from "../../failures/plain-failure";
import type { ListedSource } from "../source-kind";
import {
  createChannelLinkById,
  createChannelTabLink,
  createPlaylistFeedLink,
  createPlaylistLink,
  readYoutubeLink,
  type YoutubeLink,
} from "./youtube-links";

/** Where on YouTube a source's episodes are: a channel, or a playlist. */
export type YoutubePlace =
  /** `channelId` is null while only the channel's link is known. */
  | { form: "channel"; address: string; channelId: string | null }
  | { form: "playlist"; address: string; playlistId: string };

/** One list that yt-dlp reads episodes from: one of a channel's tabs, or a playlist. */
export interface YoutubeList {
  address: string;
  /** What its owner is called in a failure's words. */
  noun: "channel" | "playlist";
  /** The form its entries have (a Shorts tab's are Shorts); null for mixed entries, each telling its own. */
  entryForm: EpisodeForm | null;
  /**
   * True for a list in an order of its maker's choosing (a playlist): a new entry can be anywhere in it,
   * so it is read whole every time. A channel's tab has its newest entries first.
   */
  isInOwnOrder: boolean;
  /** The key, in a source's list state, of whether the app's list reaches this list's end. */
  endedStateKey: string;
  /**
   * The address of YouTube's own feed of the list's first 15 videos, which gives their exact times; null
   * where none is known.
   */
  exactTimesFeedLink: string | null;
}

/** The value, in a source's list state, of a list that the app's list reaches the end of. */
export const LIST_ENDED_STATE = "true";

/** The value of a list that has entries past the app's list. */
export const LIST_NOT_ENDED_STATE = "false";

/** One of a channel's tabs that episodes are listed from. */
interface ChannelTab {
  tabName: string;
  entryForm: EpisodeForm;
  /** The source option that the tab is listed by; null for a tab that is always listed. */
  optionId: string | null;
  /**
   * What the id of the tab's playlist starts with: YouTube keeps a playlist of a channel's uploads of
   * each form, whose id is the channel's with another start.
   */
  uploadsPlaylistIdStart: string;
}

const CHANNEL_TABS: readonly ChannelTab[] = [
  { tabName: "videos", entryForm: "regular", optionId: null, uploadsPlaylistIdStart: "UULF" },
  {
    tabName: "streams",
    entryForm: "liveBroadcast",
    optionId: YOUTUBE_OPTION_IDS.liveBroadcasts,
    uploadsPlaylistIdStart: "UULV",
  },
  {
    tabName: "shorts",
    entryForm: "short",
    optionId: YOUTUBE_OPTION_IDS.shorts,
    uploadsPlaylistIdStart: "UUSH",
  },
];

/** What a channel's id starts with. */
const CHANNEL_ID_START = "UC";

const KIND_ID: SourceKindId = "youtube";

/** Returns the place a channel's or a playlist's link is of. */
export function getPlaceOfLink(link: Exclude<YoutubeLink, { form: "video" }>): YoutubePlace {
  return link.form === "playlist"
    ? { form: "playlist", address: link.link, playlistId: link.playlistId }
    : { form: "channel", address: link.link, channelId: null };
}

/** Returns a channel's place by its id, which stays the same when the channel changes its name. */
export function getPlaceOfChannel(channelId: string): YoutubePlace {
  return { form: "channel", address: createChannelLinkById(channelId), channelId };
}

/** Returns what is kept with a source to find its place again. */
export function createLocator(place: YoutubePlace): Record<string, string> {
  if (place.form === "playlist") {
    return { playlistId: place.playlistId };
  }
  return place.channelId === null ? {} : { channelId: place.channelId };
}

/** Returns a source's place: by what was kept with it, otherwise by its link. */
export function getPlaceOfSource(source: Pick<ListedSource, "link" | "locator">): YoutubePlace {
  const { channelId, playlistId } = source.locator;
  if (playlistId) {
    return { form: "playlist", address: createPlaylistLink(playlistId), playlistId };
  }
  if (channelId) {
    return getPlaceOfChannel(channelId);
  }
  const link = readYoutubeLink(source.link);
  if (link === null || link.form === "video") {
    throw new PlainFailure("This source's link is not of a YouTube channel or playlist.");
  }
  return getPlaceOfLink(link);
}

/**
 * Returns the lists a place's episodes are read from: a playlist itself; of a channel its videos, and
 * its finished live broadcasts and its Shorts where the source's options say so.
 */
export function getListsOfPlace(
  place: YoutubePlace,
  options: Readonly<Record<string, boolean>>,
): YoutubeList[] {
  if (place.form === "playlist") {
    return [
      {
        address: place.address,
        noun: "playlist",
        entryForm: null,
        isInOwnOrder: true,
        endedStateKey: "playlistEnded",
        exactTimesFeedLink: createPlaylistFeedLink(place.playlistId),
      },
    ];
  }
  return CHANNEL_TABS.filter(
    (tab) => tab.optionId === null || isSourceOptionOn({ kindId: KIND_ID, options }, tab.optionId),
  ).map((tab) => ({
    address: createChannelTabLink(place.address, tab.tabName),
    noun: "channel",
    entryForm: tab.entryForm,
    isInOwnOrder: false,
    endedStateKey: `${tab.tabName}Ended`,
    exactTimesFeedLink: getTabFeedLink(place.channelId, tab),
  }));
}

/** Returns the address of the feed of a tab's newest videos; null while the channel's id is not known. */
function getTabFeedLink(channelId: string | null, tab: ChannelTab): string | null {
  return channelId?.startsWith(CHANNEL_ID_START)
    ? createPlaylistFeedLink(
        `${tab.uploadsPlaylistIdStart}${channelId.slice(CHANNEL_ID_START.length)}`,
      )
    : null;
}
