import type { NameDateStyle } from "@shared/downloads/download-settings";
import { formatDayAndMonth, formatSortableDay, type LocalDay } from "./local-day";
import { makeSafeFileName } from "./safe-file-name";

/** The extension of a finished sound file. */
export const SOUND_FILE_EXTENSION = ".mp3";

/**
 * The longest name a sound file gets, extension included: well inside what Windows and FAT32 allow (255),
 * and short enough for the whole path to stay inside Windows' usual limit.
 */
const LONGEST_FILE_NAME_LENGTH = 120;

/** The longest name a sound file gets without its extension. */
export const LONGEST_FILE_STEM_LENGTH = LONGEST_FILE_NAME_LENGTH - SOUND_FILE_EXTENSION.length;

/** The longest name an album's folder gets. */
const LONGEST_FOLDER_NAME_LENGTH = 80;

/**
 * Returns an episode's name: its title after the day it came out, written as the date style says (e.g.
 * "07.12 Morning briefing"), made safe for a file name. It names the episode's MP3 file (with
 * `SOUND_FILE_EXTENSION`) and is its title tag too, so an MP3 player shows the file's name. Without a known
 * day the name is the title alone.
 */
export function createEpisodeName(
  title: string,
  publishedDay: LocalDay | null,
  dateStyle: NameDateStyle,
): string {
  const date = publishedDay === null ? "" : formatNameDate(publishedDay, dateStyle);
  return makeSafeFileName(date === "" ? title : `${date} ${title}`, {
    maximumLength: LONGEST_FILE_STEM_LENGTH,
    fallbackName: "Episode",
  });
}

/** Returns the name of the folder an album's files go in: the album's name, made safe for a folder. */
export function createAlbumFolderName(albumName: string): string {
  return makeSafeFileName(albumName, {
    maximumLength: LONGEST_FOLDER_NAME_LENGTH,
    fallbackName: "Podcasts",
  });
}

/** Writes a day as an episode's name starts with it; empty for no date. */
function formatNameDate(day: LocalDay, dateStyle: NameDateStyle): string {
  switch (dateStyle) {
    case "dayAndMonth":
      return formatDayAndMonth(day);
    case "fullDate":
      return formatSortableDay(day);
    case "none":
      return "";
  }
}
