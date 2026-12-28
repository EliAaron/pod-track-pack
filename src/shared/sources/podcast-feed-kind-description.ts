import type { SourceKindDescription } from "./source-kind-description";

/** A podcast feed (RSS) given by its own address. */
export const PODCAST_FEED_KIND: SourceKindDescription = {
  label: "Podcast feed",
  linkName: "a podcast feed",
  hasItemLinks: false,
  episodeFamily: "podcast",
  isSoundConverted: false,
  options: [],
};
