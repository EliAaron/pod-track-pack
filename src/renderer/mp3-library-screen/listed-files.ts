import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";
import type { TickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/** How a sending shows on the rows of one of the MP3 library screen's lists; files are named by `getRowKey`. */
export interface SendingOnRows {
  /** The file being copied, and how far its copy is (0 to 1); null while none is. */
  copyingFile: { rowKey: string; copiedFraction: number } | null;
  /** The files the last sending copied (the one in progress too). */
  sentKeys: ReadonlySet<string>;
  /** The files the list shows ahead of their arrival in it (see `ArrivingFile`). */
  arrivingKeys: ReadonlySet<string>;
}

/** The files of one of the MP3 library screen's lists, as it shows them. */
export interface ListedFiles {
  albums: readonly ListedAlbum[];
  /** The files whose rows fade out, about to leave the list, by `getRowKey`. */
  leavingKeys: ReadonlySet<string>;
  ticks: TickedMp3LibraryFiles;
  sending: SendingOnRows;
  /** Asks the user whether to delete the given files, and deletes them when confirmed. */
  askToDelete: (files: readonly ListedFile[]) => void;
  /** True while files can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
}

/** Returns a list's files as they are now: without the ones whose rows are fading out. */
export function leaveOutLeavingFiles({
  albums,
  leavingKeys,
}: Pick<ListedFiles, "albums" | "leavingKeys">): readonly ListedFile[] {
  const files = albums.flatMap((album) => album.files);
  return leavingKeys.size === 0 ? files : files.filter((file) => !leavingKeys.has(getRowKey(file)));
}

/** Returns the files that are the list's own: without the ones it shows ahead of their arrival. */
export function leaveOutArrivingFiles(
  files: readonly ListedFile[],
  { arrivingKeys }: SendingOnRows,
): readonly ListedFile[] {
  return arrivingKeys.size === 0
    ? files
    : files.filter((file) => !arrivingKeys.has(getRowKey(file)));
}

/** Returns the files that are there already: without the downloads whose files are still to come. */
export function leaveOutDownloads(files: readonly ListedFile[]): readonly ListedFile[] {
  return files.filter((file) => file.download === undefined);
}
