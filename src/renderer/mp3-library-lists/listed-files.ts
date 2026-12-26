import type { CopyingFile } from "@shared/mp3-library/mp3-library";
import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";
import type { TickedFiles } from "./use-ticked-files";

/** Where a copied file goes, as seen from a list: out of it, to an MP3 library, or into it. */
export type CopyingDirection = "outgoing" | "arriving";

/** The file of a list that is being copied. */
interface CopyingRow {
  /** Its row's key. */
  rowKey: string;
  /** How far its copy is (0 to 1). */
  copiedFraction: number;
  direction: CopyingDirection;
}

/** How the copying of files shows on the rows of a list; files are named by `getRowKey`. */
export interface CopyingOnRows {
  /** The file being copied; null while none of the list's is. */
  copyingFile: CopyingRow | null;
  /** The files that the last copying took from the list to an MP3 library (the one in progress too). */
  copiedOutKeys: ReadonlySet<string>;
  /** The files that the last copying brought into the list (the one in progress too). */
  arrivedKeys: ReadonlySet<string>;
  /** The files the list shows ahead of their arrival in it (see `listArrivingFiles`). */
  arrivingKeys: ReadonlySet<string>;
}

/** The files of a list, as it shows them. */
export interface ListedFiles {
  albums: readonly ListedAlbum[];
  /** The files whose rows fade out, about to leave the list, by `getRowKey`. */
  leavingKeys: ReadonlySet<string>;
  ticks: TickedFiles;
  copying: CopyingOnRows;
}

/** Describes the file being copied as its row in a list shows it. */
export function describeCopyingRow(
  rowKey: string,
  { sizeBytes, copiedBytes }: CopyingFile,
  direction: CopyingDirection,
): CopyingRow {
  return { rowKey, copiedFraction: sizeBytes > 0 ? copiedBytes / sizeBytes : 0, direction };
}

/** Returns true for the album whose file is being copied. */
export function isCopyingInAlbum(album: ListedAlbum, { copyingFile }: CopyingOnRows): boolean {
  return copyingFile !== null && album.files.some((file) => getRowKey(file) === copyingFile.rowKey);
}

/** Returns true for a file that the last copying took from the list, or brought into it. */
export function isCopied(rowKey: string, { copiedOutKeys, arrivedKeys }: CopyingOnRows): boolean {
  return copiedOutKeys.has(rowKey) || arrivedKeys.has(rowKey);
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
  { arrivingKeys }: CopyingOnRows,
): readonly ListedFile[] {
  return arrivingKeys.size === 0
    ? files
    : files.filter((file) => !arrivingKeys.has(getRowKey(file)));
}

/** Returns the files that are there already: without the downloads whose files are still to come. */
export function leaveOutDownloads(files: readonly ListedFile[]): readonly ListedFile[] {
  return files.filter((file) => file.download === undefined);
}
