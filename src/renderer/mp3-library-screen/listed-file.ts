import type { Download } from "@shared/downloads/download";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";

/**
 * A file as one of the MP3 library screen's lists shows it. Among the files to send, a download for the
 * MP3 library has a row before its file is there (its title for a name, no path, no size), and its file
 * keeps that row once it is.
 */
export interface ListedFile extends Mp3LibraryFile {
  /** What tells its row apart in its list, where that isn't its path: the row began as a download's. */
  rowKey?: string;
  /** The download whose file is still to come. */
  download?: Download;
}

/** An album as one of the MP3 library screen's lists shows it. */
export interface ListedAlbum {
  /** The album's name; empty for the files in no album. */
  name: string;
  files: ListedFile[];
}

/** Returns what tells a file's row apart in its list. */
export function getRowKey(file: ListedFile): string {
  return file.rowKey ?? file.relativePath;
}
