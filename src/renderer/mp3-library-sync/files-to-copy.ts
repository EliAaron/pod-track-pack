import { toFileKey } from "@shared/mp3-library/file-key";
import { getRowKey, type ListedFile } from "@/mp3-library-lists/listed-file";
import type { ListedFiles } from "@/mp3-library-lists/listed-files";

/**
 * Returns the ticked files of an MP3 library that another one doesn't have yet: no file of the same album
 * and name that is as large.
 */
export function listTickedFilesToCopy(
  source: Pick<ListedFiles, "albums" | "ticks">,
  target: Pick<ListedFiles, "albums">,
): ListedFile[] {
  if (source.ticks.tickedKeys.size === 0) {
    return [];
  }
  const sizesThere = new Map(
    target.albums.flatMap(({ name: albumName, files }) =>
      files.map(({ name, sizeBytes }) => [toFileKey({ albumName, name }), sizeBytes]),
    ),
  );
  return source.albums.flatMap(({ name: albumName, files }) =>
    files.filter(
      (file) =>
        source.ticks.tickedKeys.has(getRowKey(file)) &&
        sizesThere.get(toFileKey({ albumName, name: file.name })) !== file.sizeBytes,
    ),
  );
}
