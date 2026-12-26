import { toFileKey, type FileIdentity } from "@shared/mp3-library/file-key";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { createAlbumFolderName } from "../downloads/episode-file-name";

/** A file in an MP3 library, with the album it counts in. */
export type AlbumFile = Mp3LibraryFile & FileIdentity;

/** A file to copy, with the path it gets below the other library's folder. */
export interface PlannedCopy {
  file: AlbumFile;
  targetRelativePath: string;
}

/** What is done with files that are to be copied to an MP3 library. */
interface CopyPlan {
  copies: PlannedCopy[];
  /** The files the library has already, as large. */
  filesThere: AlbumFile[];
  /** The files that can't be copied: another file has the place they would get. */
  filesLeftOut: AlbumFile[];
}

/** Returns every file of the albums, with the album it counts in. */
export function listAlbumFiles(albums: readonly Mp3LibraryAlbum[]): AlbumFile[] {
  return albums.flatMap(({ name: albumName, files }) =>
    files.map((file) => ({ ...file, albumName })),
  );
}

/**
 * Plans the copying of files to an MP3 library. A file goes into its album's folder; one that is there
 * already, but of another size, is replaced where it lies. Of a file that is given twice, the first counts.
 *
 * @param targetFiles All the files in the library.
 */
export function planCopies(
  files: readonly AlbumFile[],
  targetFiles: readonly AlbumFile[],
): CopyPlan {
  const targetFilesByKey = new Map(targetFiles.map((file) => [toFileKey(file), file]));
  const takenPathKeys = new Set(targetFiles.map((file) => toPathKey(file.relativePath)));
  const plannedKeys = new Set<string>();
  const plan: CopyPlan = { copies: [], filesThere: [], filesLeftOut: [] };
  for (const file of files) {
    const key = toFileKey(file);
    const fileThere = targetFilesByKey.get(key);
    const targetRelativePath = fileThere?.relativePath ?? createTargetPath(file);
    const pathKey = toPathKey(targetRelativePath);
    const isPlaceTaken = fileThere === undefined && takenPathKeys.has(pathKey);
    if (plannedKeys.has(key) || isPlaceTaken) {
      plan.filesLeftOut.push(file);
    } else if (fileThere?.sizeBytes === file.sizeBytes) {
      plan.filesThere.push(file);
    } else {
      plan.copies.push({ file, targetRelativePath });
      takenPathKeys.add(pathKey);
    }
    plannedKeys.add(key);
  }
  return plan;
}

/**
 * Returns the path a file gets in an MP3 library that doesn't have it: in the folder of its album, so it
 * counts in the same album there. One without an album tag counts by its folder, which keeps its name.
 */
function createTargetPath({ albumName, albumTag, name }: AlbumFile): string {
  if (albumName === "") {
    return name;
  }
  return `${albumTag === null ? albumName : createAlbumFolderName(albumName)}\\${name}`;
}

/** Returns one text for a path in any letter case, as Windows takes them for the same. */
function toPathKey(relativePath: string): string {
  return relativePath.normalize("NFC").toLowerCase();
}
