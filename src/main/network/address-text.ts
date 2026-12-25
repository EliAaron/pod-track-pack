/** Returns a text as written in an address with its `%XX` decoded; as it is where that can't be done. */
export function decodeAddressText(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
