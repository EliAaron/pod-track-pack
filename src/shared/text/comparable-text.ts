/** Hebrew vowel points and cantillation marks, which the same word is written with or without. */
const HEBREW_POINTS_PATTERN = /[\u0591-\u05C7]/g;

/** Quotation marks of every kind, written as the plain one (Hebrew gershayim included). */
const DOUBLE_QUOTES_PATTERN = /[\u201C\u201D\u201E\u05F4\u00AB\u00BB]/g;

/** Apostrophes of every kind, written as the plain one (Hebrew geresh included). */
const SINGLE_QUOTES_PATTERN = /[\u2018\u2019\u05F3\u0060\u00B4]/g;

/** Runs of anything that is not a letter or a digit, in any language. */
const WORD_SEPARATORS_PATTERN = /[^\p{L}\p{N}]+/u;

/**
 * Returns a text in the form texts are compared in, whatever their language: one letter case, one way of
 * writing each character (full-width letters, quotation marks, Hebrew with or without points), and single
 * spaces.
 */
export function toComparableText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(HEBREW_POINTS_PATTERN, "")
    .replace(DOUBLE_QUOTES_PATTERN, '"')
    .replace(SINGLE_QUOTES_PATTERN, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Returns a text's words in their comparable form: its runs of letters and digits, punctuation set aside. */
export function toComparableWords(text: string): string[] {
  return toComparableText(text)
    .split(WORD_SEPARATORS_PATTERN)
    .filter((word) => word.length > 0);
}
