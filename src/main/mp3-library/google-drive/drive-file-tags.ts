import type { SoundFileTags } from "../../sound-files/sound-tag-reader";

// A file's album, title, and page link are written beside it in Google Drive, as entries that each have a
// name and a text, so a library can be listed without fetching its files. An entry has little room, so a long
// text goes into several: "title", "title2", and so on.

/** The most room of an entry: its name and its text together, as UTF-8. */
const LONGEST_ENTRY_BYTES = 124;

/** A tag's entries. */
interface TagEntries {
  /** The name of the first one. */
  name: string;
  /** How many there can be at most: a file has room for 30 in all. */
  maximumCount: number;
}

const TAG_ENTRIES: Readonly<Record<keyof SoundFileTags, TagEntries>> = {
  albumTag: { name: "album", maximumCount: 8 },
  titleTag: { name: "title", maximumCount: 11 },
  pageUrl: { name: "page", maximumCount: 11 },
};

/**
 * Returns the entries to write beside a file for its tags. A tag that is too long for them is left out, as
 * though the file had none.
 */
function writeTagEntries(tags: SoundFileTags): Record<string, string> {
  return {
    ...writeEntries(tags.albumTag, TAG_ENTRIES.albumTag),
    ...writeEntries(tags.titleTag, TAG_ENTRIES.titleTag),
    ...writeEntries(tags.pageUrl, TAG_ENTRIES.pageUrl),
  };
}

/**
 * Returns the entries to write beside a file that has others already, for its new tags: those of the tags
 * before that no new one replaces are taken away (null).
 */
export function replaceTagEntries(
  entriesBefore: Readonly<Record<string, string>>,
  tags: SoundFileTags,
): Record<string, string | null> {
  const outdatedNames = Object.keys(entriesBefore).filter(isTagEntryName);
  return {
    ...Object.fromEntries(outdatedNames.map((name) => [name, null])),
    ...writeTagEntries(tags),
  };
}

/** Reads a file's tags from the entries beside it; a tag without entries is null. */
export function readTagEntries(entries: Readonly<Record<string, string>>): SoundFileTags {
  return {
    albumTag: readEntries(entries, TAG_ENTRIES.albumTag),
    titleTag: readEntries(entries, TAG_ENTRIES.titleTag),
    pageUrl: readEntries(entries, TAG_ENTRIES.pageUrl),
  };
}

function writeEntries(
  text: string | null,
  { name, maximumCount }: TagEntries,
): Record<string, string> {
  const parts = splitText([...(text ?? "")], name);
  return parts.length > maximumCount
    ? {}
    : Object.fromEntries(parts.map((part, index) => [writeEntryName(name, index), part]));
}

function readEntries(
  entries: Readonly<Record<string, string>>,
  { name, maximumCount }: TagEntries,
): string | null {
  const parts = Array.from(
    { length: maximumCount },
    (_part, index) => entries[writeEntryName(name, index)],
  );
  const endIndex = parts.indexOf(undefined);
  const text = parts.slice(0, endIndex === -1 ? maximumCount : endIndex).join("");
  return text === "" ? null : text;
}

function isTagEntryName(entryName: string): boolean {
  return Object.values(TAG_ENTRIES).some(({ name, maximumCount }) =>
    Array.from({ length: maximumCount }, (_name, index) => writeEntryName(name, index)).includes(
      entryName,
    ),
  );
}

function writeEntryName(name: string, index: number): string {
  return index === 0 ? name : `${name}${index + 1}`;
}

/** Splits a text into parts that each have room in an entry. */
function splitText(characters: readonly string[], entryName: string): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < characters.length) {
    const roomBytes =
      LONGEST_ENTRY_BYTES - Buffer.byteLength(writeEntryName(entryName, parts.length));
    const end = findPartEnd(characters, start, roomBytes);
    parts.push(characters.slice(start, end).join(""));
    start = end;
  }
  return parts;
}

/** Finds where a part that begins at a character ends: as far as it has room, but not beside a space. */
function findPartEnd(characters: readonly string[], start: number, roomBytes: number): number {
  let end = start;
  let partBytes = 0;
  for (const character of characters.slice(start, start + roomBytes)) {
    partBytes += Buffer.byteLength(character);
    if (partBytes > roomBytes) {
      break;
    }
    end++;
  }
  if (end === characters.length) {
    return end;
  }
  // A space at the end of an entry's text might not be kept
  const isBesideSpace = (cut: number) => characters[cut - 1] === " " || characters[cut] === " ";
  let cut = end;
  while (cut > start && isBesideSpace(cut)) {
    cut--;
  }
  return cut > start ? cut : end;
}
