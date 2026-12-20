import type { EpisodeForm, ListedEpisode } from "@shared/sources/listed-episode";
import { isPlainObject } from "@shared/json/plain-object";
import { readNumberField, readTextField, toIsoTime } from "./json-fields";
import { createVideoPageLink } from "./youtube-links";

// Reads what yt-dlp writes when it lists a channel's tab or a playlist without visiting each video.

/**
 * The states of a broadcast that is not ready to be heard: still running, only scheduled, or just ended
 * and not yet turned into a video.
 */
const UNFINISHED_BROADCAST_STATES = new Set(["is_live", "is_upcoming", "post_live"]);

/** The titles YouTube gives a playlist's entries that can't be seen. */
const UNAVAILABLE_ENTRY_TITLES = new Set(["[Private video]", "[Deleted video]"]);

/** How yt-dlp marks the videos that are given only to an account: members, paying users, their owner. */
const ACCOUNT_ONLY_AVAILABILITIES = new Set([
  "subscriber_only",
  "premium_only",
  "needs_auth",
  "private",
]);

/** Returns true for a video or an entry that is a broadcast not ready to be heard. */
export function isUnfinishedBroadcast(videoOrEntry: Record<string, unknown>): boolean {
  return UNFINISHED_BROADCAST_STATES.has(readTextField(videoOrEntry, "live_status") ?? "");
}

/** One entry of a list, read. */
export interface ReadListEntry {
  /** The video's id; null for an entry that can't be read at all. */
  videoId: string | null;
  /**
   * The entry as an episode; null for one to leave out: a broadcast not ready to be heard (it is listed
   * once it is), a video that is gone, a video that is given only to an account.
   */
  episode: ListedEpisode | null;
}

/**
 * Reads one entry of a list.
 *
 * @param formInList The form the list's entries have (a Shorts tab's are Shorts); null for a list of
 *   mixed entries (a playlist), where each entry's own values tell.
 */
export function readListEntry(entry: unknown, formInList: EpisodeForm | null): ReadListEntry {
  const videoId = isPlainObject(entry) ? readTextField(entry, "id") : null;
  if (!isPlainObject(entry) || videoId === null) {
    return { videoId: null, episode: null };
  }
  const title = readTextField(entry, "title");
  if (title === null || isLeftOut(entry, title)) {
    return { videoId, episode: null };
  }
  const listedSeconds = readNumberField(entry, "timestamp");
  const lengthSeconds = readNumberField(entry, "duration");
  const episode: ListedEpisode = {
    id: videoId,
    title,
    publishedAt: toIsoTime(listedSeconds),
    // A list gives a video's date only roughly, as its age ("3 weeks ago")
    isPublishedAtApproximate: listedSeconds !== null,
    lengthSeconds: lengthSeconds !== null && lengthSeconds > 0 ? Math.round(lengthSeconds) : null,
    sizeBytes: null,
    mediaUrl: null,
    pageUrl: createVideoPageLink(videoId),
    form: formInList ?? readEntryForm(entry),
  };
  return { videoId, episode };
}

/** Returns true for an entry that is not an episode to list (see `ReadListEntry.episode`). */
function isLeftOut(entry: Record<string, unknown>, title: string): boolean {
  return (
    UNAVAILABLE_ENTRY_TITLES.has(title) ||
    isUnfinishedBroadcast(entry) ||
    ACCOUNT_ONLY_AVAILABILITIES.has(readTextField(entry, "availability") ?? "")
  );
}

/** Tells an entry's form from its own values: a Short by its address, a finished broadcast by its state. */
function readEntryForm(entry: Record<string, unknown>): EpisodeForm {
  if (readTextField(entry, "url")?.includes("/shorts/")) {
    return "short";
  }
  return readTextField(entry, "live_status") === "was_live" ? "liveBroadcast" : "regular";
}

/** What a list says of itself, beside its entries. */
export interface ListFacts {
  /** The channel's name. */
  channelName: string | null;
  /** The list's own title: a playlist's name; for a channel's tab the channel's name with the tab's. */
  title: string | null;
  /** The id of the channel the list belongs to. */
  channelId: string | null;
  /** The list's largest picture: a channel's own picture (not its banner), a playlist's cover. */
  pictureUrl: string | null;
  entries: unknown[];
}

/** Reads a list's description (yt-dlp's single JSON value for a list). */
export function readListFacts(listDescription: unknown): ListFacts {
  const list = isPlainObject(listDescription) ? listDescription : {};
  return {
    channelName: readTextField(list, "channel") ?? readTextField(list, "uploader"),
    title: readTextField(list, "title"),
    channelId: readTextField(list, "channel_id"),
    pictureUrl: findLargestPicture(list.thumbnails),
    entries: Array.isArray(list.entries) ? list.entries : [],
  };
}

/** The id yt-dlp gives a channel's own picture at its full size. */
const CHANNEL_PICTURE_ID = "avatar_uncropped";

/**
 * Returns the address of a list's picture: a channel's own picture where the list has one, otherwise the
 * widest square picture, otherwise the widest of any shape (a channel's other pictures are its banner).
 */
function findLargestPicture(thumbnails: unknown): string | null {
  const pictures = (Array.isArray(thumbnails) ? thumbnails : []).filter(isPlainObject);
  const widthOf = (picture: Record<string, unknown>) => readNumberField(picture, "width") ?? 0;
  const widestFirst = [...pictures].sort((first, second) => widthOf(second) - widthOf(first));
  const chosenPicture =
    pictures.find((picture) => readTextField(picture, "id") === CHANNEL_PICTURE_ID) ??
    widestFirst.find(
      (picture) => widthOf(picture) > 0 && widthOf(picture) === readNumberField(picture, "height"),
    ) ??
    widestFirst[0];
  return chosenPicture ? readTextField(chosenPicture, "url") : null;
}
