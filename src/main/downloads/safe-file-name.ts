/** Characters that take no room and only steer how text is laid out (direction marks, joiners). */
const INVISIBLE_CHARACTERS_PATTERN = /\p{Cf}/gu;

/** The characters Windows and FAT32 don't allow in a name (the double quote apart), and control characters. */
const FORBIDDEN_CHARACTERS_PATTERN = /[<>:/\\|?*\p{Cc}]/gu;

/** What may not end a name on Windows: dots and spaces. */
const FORBIDDEN_ENDING_PATTERN = /[. ]+$/;

/** The longest name Windows and FAT32 take, in the units they count (UTF-16). */
const LONGEST_ALLOWED_NAME_LENGTH = 255;

/** What a shortened name is left ending with when the cut falls after a separator. */
const SEPARATOR_ENDING_PATTERN = /[ .,;\-–—]+$/;

/** The names Windows keeps for devices, whatever follows their first dot. */
const RESERVED_NAME_PATTERN = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** Options of `makeSafeFileName`. */
interface SafeFileNameOptions {
  /** The longest name to return, in the units Windows and FAT32 count (UTF-16). */
  maximumLength: number;
  /** The name to return when nothing of the given one can be kept. */
  fallbackName: string;
}

/**
 * Makes a text usable as the name of a file or folder on Windows and on a FAT32 drive: the characters
 * they don't allow are replaced, invisible ones removed, a long name shortened at a word's end, and the
 * names Windows keeps for devices avoided. Letters of any language are kept as they are. The extension,
 * if the name is to have one, is added by the caller afterwards.
 */
export function makeSafeFileName(name: string, options: SafeFileNameOptions): string {
  const cleanName = name
    .normalize("NFC")
    .replace(INVISIBLE_CHARACTERS_PATTERN, "")
    .replaceAll('"', "'")
    .replace(FORBIDDEN_CHARACTERS_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
  const safeName = shortenAtWordEnd(cleanName, options.maximumLength).replace(
    FORBIDDEN_ENDING_PATTERN,
    "",
  );
  if (safeName.length === 0) {
    return options.fallbackName;
  }
  return isReservedName(safeName) ? `_${safeName}` : safeName;
}

/** Returns true for a name that Windows and FAT32 take as it is, for a file or a folder. */
export function isAllowedFileName(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= LONGEST_ALLOWED_NAME_LENGTH &&
    !name.includes('"') &&
    name.search(FORBIDDEN_CHARACTERS_PATTERN) === -1 &&
    !FORBIDDEN_ENDING_PATTERN.test(name) &&
    !isReservedName(name)
  );
}

/**
 * Shortens a text to a length: cut at the end of its last whole word, unless that would lose most of it
 * (one very long word), and never through the middle of a character.
 */
function shortenAtWordEnd(text: string, maximumLength: number): string {
  if (text.length <= maximumLength) {
    return text;
  }
  const cutText = withoutHalfCharacterAtEnd(text.slice(0, maximumLength));
  const isCutAtWordEnd = text.charAt(cutText.length) === " ";
  const lastSpaceIndex = cutText.lastIndexOf(" ");
  const wholeWords =
    isCutAtWordEnd || lastSpaceIndex < maximumLength / 2
      ? cutText
      : cutText.slice(0, lastSpaceIndex);
  return wholeWords.replace(SEPARATOR_ENDING_PATTERN, "");
}

/** Removes the first half of a two-unit character (e.g. an emoji) left at a text's end by a cut. */
function withoutHalfCharacterAtEnd(text: string): string {
  const lastUnit = text.charCodeAt(text.length - 1);
  const isFirstHalf = lastUnit >= 0xd800 && lastUnit <= 0xdbff;
  return isFirstHalf ? text.slice(0, -1) : text;
}

/** True for a name whose part before its first dot is one Windows keeps for a device (e.g. "NUL.txt"). */
function isReservedName(name: string): boolean {
  const partBeforeFirstDot = name.split(".")[0] ?? name;
  return RESERVED_NAME_PATTERN.test(partBeforeFirstDot.trim());
}
