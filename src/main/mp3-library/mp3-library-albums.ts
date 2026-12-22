import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { compareNames } from "./name-order";
import { planFileChanges } from "./organizing-plan";
import { splitRelativePath } from "./mp3-library-paths";

/** A sound file found in the MP3 library's folder, with the album and title its tags give. */
export interface FoundSoundFile {
  /** Its path below the MP3 library's folder, e.g. "Health\19.12 Sleep.mp3". */
  relativePath: string;
  sizeBytes: number;
  /** The album its tags name; null when they name none (or can't be read). */
  albumTag: string | null;
  /** The title its tags give; null when they give none (or can't be read). */
  titleTag: string | null;
}

/**
 * Describes a found file as the MP3 library screen shows it: with what Organize would change in it, by the
 * organizing settings.
 */
export function describeMp3LibraryFile(
  file: FoundSoundFile,
  organizingSettings: Mp3LibraryOrganizingSettings,
): Mp3LibraryFile {
  return {
    relativePath: file.relativePath,
    name: splitRelativePath(file.relativePath).at(-1) ?? file.relativePath,
    albumTag: file.albumTag,
    titleTag: file.titleTag,
    plannedChanges: planFileChanges(file, organizingSettings),
    sizeBytes: file.sizeBytes,
  };
}

/**
 * Returns the album a file counts in: its album tag, or without one the folder it lies in directly below
 * the MP3 library's folder; empty for a file with neither.
 */
function findAlbumName(file: Mp3LibraryFile): string {
  if (file.albumTag !== null) {
    return file.albumTag;
  }
  const parts = splitRelativePath(file.relativePath);
  return parts.length > 1 ? (parts[0] ?? "") : "";
}

/**
 * Groups files into albums as MP3 players do: by album tag, a file without one under its folder's name.
 * Album names that differ only in letter case are one album, named as its first file has it. Albums and
 * their files are in the order of their names; the files in no album come last.
 */
export function groupFilesByAlbum(files: readonly Mp3LibraryFile[]): Mp3LibraryAlbum[] {
  const albumsByKey = new Map<string, Mp3LibraryAlbum>();
  for (const file of files) {
    const name = findAlbumName(file);
    const key = name.normalize("NFC").toLowerCase();
    const album = albumsByKey.get(key) ?? { name, files: [] };
    album.files.push(file);
    albumsByKey.set(key, album);
  }
  const albums = [...albumsByKey.values()];
  for (const album of albums) {
    album.files.sort((first, second) => compareNames(first.name, second.name));
  }
  return albums.sort(compareAlbums);
}

/** Orders albums by name, with the files in no album last. */
function compareAlbums(first: Mp3LibraryAlbum, second: Mp3LibraryAlbum): number {
  if ((first.name === "") !== (second.name === "")) {
    return first.name === "" ? 1 : -1;
  }
  return compareNames(first.name, second.name);
}
