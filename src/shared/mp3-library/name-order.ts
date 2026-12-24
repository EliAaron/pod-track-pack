const NAME_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * Orders names as Windows Explorer shows them: letters without regard to case, and numbers by their
 * value ("2" before "10"). For `Array.sort`.
 */
export function compareNames(firstName: string, secondName: string): number {
  return NAME_COLLATOR.compare(firstName, secondName);
}

/**
 * Orders albums by their names as the MP3 library's list has them: like `compareNames`, with the album
 * without a name (the files in no album) last.
 */
export function compareAlbumNames(firstName: string, secondName: string): number {
  if ((firstName === "") !== (secondName === "")) {
    return firstName === "" ? 1 : -1;
  }
  return compareNames(firstName, secondName);
}
