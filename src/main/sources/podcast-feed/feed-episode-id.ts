/**
 * The shortest id a feed gives its entries that is taken as it is. A shorter one (e.g. "42") could be the
 * id of another feed's entry too, so it gets the feed's own address in front.
 */
const SHORTEST_ID_KEPT_AS_IS_CHARACTERS = 12;

/** What a feed says of an entry that can tell it apart. */
interface FeedEntryIdentity {
  /** The entry's `guid`, where it has one. */
  guid: string | null;
  /** The address of the entry's sound file. */
  mediaUrl: string;
}

/**
 * Returns the id a feed's entry is known by: its guid, otherwise the address of its sound file without
 * the address's query. A guid too short to be the only one of its kind gets the feed's host and path in
 * front.
 */
export function createFeedEpisodeId(entry: FeedEntryIdentity, feedUrl: string): string {
  const guid = entry.guid?.trim() ?? "";
  if (guid === "") {
    return removeAddressQuery(entry.mediaUrl);
  }
  return guid.length >= SHORTEST_ID_KEPT_AS_IS_CHARACTERS
    ? guid
    : `${describeFeedPlace(feedUrl)}#${guid}`;
}

/** Returns an address without its query and fragment, e.g. without the tracking values after "?". */
export function removeAddressQuery(address: string): string {
  return address.replace(/[?#].*$/, "");
}

/** Returns a feed's host and path, e.g. "feeds.megaphone.fm/israelupdate". */
function describeFeedPlace(feedUrl: string): string {
  if (!URL.canParse(feedUrl)) {
    return feedUrl;
  }
  const { host, pathname } = new URL(feedUrl);
  return `${host}${pathname.replace(/\/+$/, "")}`;
}
