import { formatSortableDay, type LocalDay } from "./local-day";
import { makeSafeFileName } from "./safe-file-name";

/** The extension of a finished sound file. */
export const SOUND_FILE_EXTENSION = ".mp3";

/**
 * The longest name a sound file gets, extension included: well inside what Windows and FAT32 allow (255),
 * and short enough for the whole path to stay inside Windows' usual limit.
 */
const LONGEST_FILE_NAME_LENGTH = 120;

/** The longest name an album's folder gets. */
const LONGEST_FOLDER_NAME_LENGTH = 80;

/**
 * Returns the name of an episode's MP3 file: the day it came out and its title, e.g.
 * "2026-12-19 Morning briefing.mp3", so an album's files sort in the order they came out. Without a known
 * day the name is the title alone.
 */
export function createEpisodeFileName(title: string, publishedDay: LocalDay | null): string {
  const datedTitle = publishedDay ? `${formatSortableDay(publishedDay)} ${title}` : title;
  const safeName = makeSafeFileName(datedTitle, {
    maximumLength: LONGEST_FILE_NAME_LENGTH - SOUND_FILE_EXTENSION.length,
    fallbackName: "Episode",
  });
  return `${safeName}${SOUND_FILE_EXTENSION}`;
}

/** Returns the name of the folder an album's files go in: the album's name, made safe for a folder. */
export function createAlbumFolderName(albumName: string): string {
  return makeSafeFileName(albumName, {
    maximumLength: LONGEST_FOLDER_NAME_LENGTH,
    fallbackName: "Podcasts",
  });
}
