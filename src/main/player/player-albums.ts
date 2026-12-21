import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import { createAlbumFolderName } from "../downloads/episode-file-name";
import { compareNames } from "./name-order";

/** A sound file found in the player's folder, with the album its tags name. */
export interface FoundSoundFile {
  /** Its path below the player's folder, e.g. "Health\2026-12-19 Sleep.mp3". */
  relativePath: string;
  sizeBytes: number;
  /** The album its tags name; null when they name none (or can't be read). */
  albumTag: string | null;
}

/** Splits a path below the player's folder into its parts (Windows writes "\", "/" is taken too). */
function splitRelativePath(relativePath: string): string[] {
  return relativePath.split(/[\\/]/).filter((part) => part !== "");
}

/** Returns true when two names are the same to Windows, which doesn't tell letter case apart. */
function isSameName(first: string, second: string): boolean {
  return first.normalize("NFC").toLowerCase() === second.normalize("NFC").toLowerCase();
}

/**
 * Describes a found file as the Player screen shows it. It is misplaced when it has an album tag but
 * doesn't lie directly in the folder the app gives that album (the album's name, made safe for a folder).
 */
export function describePlayerFile(file: FoundSoundFile): PlayerFile {
  const parts = splitRelativePath(file.relativePath);
  const name = parts.at(-1) ?? file.relativePath;
  const folderPath = parts.slice(0, -1).join("\\");
  const isMisplaced =
    file.albumTag !== null && !isSameName(folderPath, createAlbumFolderName(file.albumTag));
  return {
    relativePath: file.relativePath,
    name,
    albumTag: file.albumTag,
    isMisplaced,
    sizeBytes: file.sizeBytes,
  };
}

/**
 * Returns the album a file counts in: its album tag, or without one the folder it lies in directly below
 * the player's folder; empty for a file with neither.
 */
function findAlbumName(file: PlayerFile): string {
  if (file.albumTag !== null) {
    return file.albumTag;
  }
  const parts = splitRelativePath(file.relativePath);
  return parts.length > 1 ? (parts[0] ?? "") : "";
}

/**
 * Groups files into albums as the player does: by album tag, a file without one under its folder's name.
 * Album names that differ only in letter case are one album, named as its first file has it. Albums and
 * their files are in the order of their names; the files in no album come last.
 */
export function groupFilesByAlbum(files: readonly PlayerFile[]): PlayerAlbum[] {
  const albumsByKey = new Map<string, PlayerAlbum>();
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
function compareAlbums(first: PlayerAlbum, second: PlayerAlbum): number {
  if ((first.name === "") !== (second.name === "")) {
    return first.name === "" ? 1 : -1;
  }
  return compareNames(first.name, second.name);
}
