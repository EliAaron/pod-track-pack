/** Returns what tells an album apart from others: its name, letter case aside, as MP3 players take it. */
export function toAlbumKey(albumName: string): string {
  return albumName.normalize("NFC").trim().toLowerCase();
}
