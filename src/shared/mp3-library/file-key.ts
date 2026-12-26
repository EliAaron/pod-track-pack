import { toAlbumKey } from "./album-key";

/** What tells a file in an MP3 library apart from the others: two are the same when both are. */
export interface FileIdentity {
  /** The album it counts in (see `Mp3LibraryAlbum`). */
  albumName: string;
  /** Its file name. */
  name: string;
}

/** Returns one text that is the same for the same file in any MP3 library, letter case aside. */
export function toFileKey({ albumName, name }: FileIdentity): string {
  // No name of a file or an album has a line end
  return `${toAlbumKey(albumName)}\n${name.normalize("NFC").toLowerCase()}`;
}
