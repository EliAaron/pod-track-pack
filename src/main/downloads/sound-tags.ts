import { formatSortableDay, type LocalDay } from "./local-day";

// How an MP3 file's tags are written, in one place: the values, and the ffmpeg arguments that store them.

/** The genre every file is tagged with. */
const GENRE = "Podcast";

/** The tags written into an MP3 file. */
export interface SoundTags {
  album: string;
  /** Also written as the album's artist, so players that group by either show one album. */
  artist: string;
  title: string;
  /** The day it came out, e.g. "2026-12-19"; null when not known (no date is then written). */
  date: string | null;
  genre: string;
}

/** What an episode's tags are made from. */
interface TaggedEpisode {
  /** The channel's tag name. */
  albumName: string;
  /** The title to tag it with: its name (see `createEpisodeName`), as its file is named. */
  title: string;
  /** The day the episode came out; null when not known. */
  publishedDay: LocalDay | null;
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
  };
}

/**
 * Returns the ffmpeg arguments (for the output file) that write the tags fresh: whatever tags and
 * chapters the sound came with are dropped, and the new ones are stored as ID3v2.3, which keeps text of
 * any language (Hebrew too) as UTF-16 and is the version simple players read most widely; no ID3v1 tag,
 * which can't hold such text.
 */
export function createTagArguments(tags: SoundTags): string[] {
  return [
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    "-id3v2_version",
    "3",
    "-write_id3v1",
    "0",
    ...createTagArgument("title", tags.title),
    ...createTagArgument("album", tags.album),
    ...createTagArgument("artist", tags.artist),
    ...createTagArgument("album_artist", tags.artist),
    ...createTagArgument("genre", tags.genre),
    ...(tags.date === null ? [] : createTagArgument("date", tags.date)),
  ];
}

/** Changes to the tags of a file that has some; null leaves a tag as it is. */
export interface SoundTagChanges {
  album: string | null;
  title: string | null;
}

/**
 * Returns the ffmpeg arguments (for the output file) that keep the tags a file has and change some: stored
 * as ID3v2.3, as new files' tags are (see `createTagArguments`), with no ID3v1 tag.
 */
export function createTagChangeArguments(changes: SoundTagChanges): string[] {
  return [
    "-id3v2_version",
    "3",
    "-write_id3v1",
    "0",
    ...(changes.title === null ? [] : createTagArgument("title", toOneLine(changes.title))),
    ...(changes.album === null ? [] : createTagArgument("album", toOneLine(changes.album))),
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
