/**
 * A group of kinds whose episodes carry the same ids, so an episode is the same one whichever of them
 * listed it: every podcast kind ends up reading a podcast feed, and the video kinds know a video by its
 * YouTube id (a kind gives a video that has none an id of its own that can't be taken for one).
 */
export type EpisodeFamily = "podcast" | "youtube";

/** An on/off choice that a kind of source offers for each of its sources. */
interface SourceOptionDescription {
  id: string;
  label: string;
  /** What switching it on does, in a line. */
  description: string;
  isOnByDefault: boolean;
}

/** What the pages know about a kind of source. Each kind has one, in a file of its own beside this one. */
export interface SourceKindDescription {
  /** The kind's name, e.g. "Apple Podcasts". */
  label: string;
  /** How the kind is named among the links that can be pasted, e.g. "a podcast feed". */
  linkName: string;
  /** True when the link of one episode or video can be read too, not only that of a whole source. */
  hasItemLinks: boolean;
  episodeFamily: EpisodeFamily;
  /** True when the kind's sound is converted to MP3 (a podcast's own MP3 is kept as it is). */
  isSoundConverted: boolean;
  options: readonly SourceOptionDescription[];
}
