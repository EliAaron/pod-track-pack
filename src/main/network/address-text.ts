/** Returns a text as written in an address with its `%XX` decoded; as it is where that can't be done. */
export function decodeAddressText(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Returns an address without its query and fragment, e.g. without the tracking values after "?". */
export function removeAddressQuery(address: string): string {
  return address.replace(/[?#].*$/, "");
}
