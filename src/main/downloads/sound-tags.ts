import type { Mp3FileTags } from "@shared/single-link/linked-item";
import { formatSortableDay, type LocalDay } from "./local-day";

// How an MP3 file's tags are written, in one place: the values, and the ffmpeg arguments that store them.

/** The genre every episode's file is tagged with. */
const GENRE = "Podcast";

/**
 * The name of the tag that holds the link of the page a file came from: the name ffmpeg and yt-dlp know
 * it by. In an MP3 file it is a text tag of the user's own kind (a TXXX frame), which players pass over.
 */
export const PAGE_URL_TAG_NAME = "purl";

/** The tags written into an MP3 file. */
export interface SoundTags {
  album: string;
  /** Also written as the album's artist, so players that group by either show one album. */
  artist: string;
  title: string;
  /** When it came out, e.g. "2026-12-19"; null when not known (no date is then written). */
  date: string | null;
  /** Null for none. */
  genre: string | null;
  /** The link of the page it came from (e.g. the episode's); null for none. */
  pageUrl: string | null;
}

/** What an episode's tags are made from. */
interface TaggedEpisode {
  /** The channel's tag name. */
  albumName: string;
  /** The title to tag it with: its name (see `createEpisodeName`), as its file is named. */
  title: string;
  /** The day the episode came out; null when not known. */
  publishedDay: LocalDay | null;
  /** The link of the episode's page; null when not known. */
  pageUrl: string | null;
}

/** Returns the tags of an episode's MP3 file. */
export function createSoundTags(episode: TaggedEpisode): SoundTags {
  const { publishedDay } = episode;
  return {
    album: toOneLine(episode.albumName),
    artist: toOneLine(episode.albumName),
    title: toOneLine(episode.title),
    date: publishedDay ? formatSortableDay(publishedDay) : null,
    genre: GENRE,
    pageUrl: episode.pageUrl,
  };
}

/**
 * Returns the tags of an MP3 file of its own as the user gave them, each on one line; an empty date
 * writes none, and no genre is written (what the file holds is the user's to say).
 *
 * @param pageUrl The link of the page the file came from; null when not known.
 */
export function createGivenSoundTags(
  given: Omit<Mp3FileTags, "hasCover">,
  pageUrl: string | null,
): SoundTags {
  return {
    album: toOneLine(given.album),
    artist: toOneLine(given.artist),
    title: toOneLine(given.title),
    date: toOneLine(given.date) || null,
    genre: null,
    pageUrl,
  };
}

/**
 * The free room left inside a file's ID3v2 tag, so a change of its tags (by Organize) fits in the tag
 * and is written over it alone, without the whole file being written again.
 */
const TAG_FREE_ROOM_BYTES = 4096;

/**
 * The ffmpeg arguments (for the output file) of how tags are stored: as ID3v2.3, which keeps text of any
 * language (Hebrew too) as UTF-16 and is the version simple players read most widely, with free room
 * inside it; no ID3v1 tag, which can't hold such text.
 */
const TAG_FORM_ARGUMENTS = [
  "-id3v2_version",
  "3",
  "-metadata_header_padding",
  String(TAG_FREE_ROOM_BYTES),
  "-write_id3v1",
  "0",
];

/**
 * Returns the ffmpeg arguments (for the output file) that write the tags fresh: whatever tags and
 * chapters the sound came with are dropped, and the new ones are stored in the tags' form (see
 * `TAG_FORM_ARGUMENTS`).
 */
export function createTagArguments(tags: SoundTags): string[] {
  return [
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    ...TAG_FORM_ARGUMENTS,
    ...createTagArgument("title", tags.title),
    ...createTagArgument("album", tags.album),
    ...createTagArgument("artist", tags.artist),
    ...createTagArgument("album_artist", tags.artist),
    ...(tags.genre === null ? [] : createTagArgument("genre", tags.genre)),
    ...(tags.date === null ? [] : createTagArgument("date", tags.date)),
    ...(tags.pageUrl === null ? [] : createTagArgument(PAGE_URL_TAG_NAME, tags.pageUrl)),
  ];
}

/** Changes to the tags of a file that has some; null leaves a tag as it is. */
export interface SoundTagChanges {
  album: string | null;
  title: string | null;
}

/** Returns a change's new texts as the tags hold them (each on one line); null leaves a tag as it is. */
export function tidyTagChanges(changes: SoundTagChanges): SoundTagChanges {
  return {
    album: changes.album === null ? null : toOneLine(changes.album),
    title: changes.title === null ? null : toOneLine(changes.title),
  };
}

/**
 * Returns the ffmpeg arguments (for the output file) that keep the tags a file has and change some,
 * stored in the form new files' tags are (see `TAG_FORM_ARGUMENTS`).
 */
export function createTagChangeArguments(changes: SoundTagChanges): string[] {
  const { album, title } = tidyTagChanges(changes);
  return [
    ...TAG_FORM_ARGUMENTS,
    ...(title === null ? [] : createTagArgument("title", title)),
    ...(album === null ? [] : createTagArgument("album", album)),
  ];
}

/**
 * Returns the ffmpeg arguments (for the output file) that store a picture given as a second input as
 * the file's cover: kept as the JPEG it is, and marked as the front cover.
 */
export function createCoverArguments(): string[] {
  return [
    "-c:v",
    "copy",
    "-disposition:v:0",
    "attached_pic",
    "-metadata:s:v",
    "title=Album cover",
    "-metadata:s:v",
    "comment=Cover (front)",
  ];
}

function createTagArgument(tagName: string, value: string): string[] {
  return ["-metadata", `${tagName}=${value}`];
}

/** A tag's text on one line: line breaks and runs of spaces become single spaces. */
function toOneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
