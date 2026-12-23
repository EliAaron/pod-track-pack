/** The ids of the kinds of source the app reads episodes from. */
export const SOURCE_KIND_IDS = [
  "podcastFeed",
  "applePodcasts",
  "podcastAddict",
  "youtube",
] as const;

/** The id of a kind of source. */
export type SourceKindId = (typeof SOURCE_KIND_IDS)[number];

/**
 * A group of kinds whose episodes carry the same ids: every podcast kind ends up reading a podcast feed,
 * so an episode is the same one whichever of them listed it.
 */
export type EpisodeFamily = "podcast" | "youtube";

/** An on/off choice that a kind of source offers for each of its sources. */
interface SourceOptionDescriptor {
  id: string;
  label: string;
  /** What switching it on does, in a line. */
  description: string;
  isOnByDefault: boolean;
}

/** What the pages know about a kind of source. */
interface SourceKindDescriptor {
  /** The kind's name, e.g. "Apple Podcasts". */
  label: string;
  episodeFamily: EpisodeFamily;
  /** True when the kind's sound is converted to MP3 (a podcast's own MP3 is kept as it is). */
  isSoundConverted: boolean;
  options: readonly SourceOptionDescriptor[];
}

/** The ids of the YouTube kind's options. */
export const YOUTUBE_OPTION_IDS = { shorts: "shorts", liveBroadcasts: "liveBroadcasts" } as const;

/** Every kind of source, by id. */
export const SOURCE_KINDS: Readonly<Record<SourceKindId, SourceKindDescriptor>> = {
  podcastFeed: {
    label: "Podcast feed",
    episodeFamily: "podcast",
    isSoundConverted: false,
    options: [],
  },
  applePodcasts: {
    label: "Apple Podcasts",
    episodeFamily: "podcast",
    isSoundConverted: false,
    options: [],
  },
  podcastAddict: {
    label: "Podcast Addict",
    episodeFamily: "podcast",
    isSoundConverted: false,
    options: [],
  },
  youtube: {
    label: "YouTube",
    episodeFamily: "youtube",
    isSoundConverted: true,
    options: [
      {
        id: YOUTUBE_OPTION_IDS.shorts,
        label: "Shorts",
        description: "Include the channel's Shorts.",
        isOnByDefault: false,
      },
      {
        id: YOUTUBE_OPTION_IDS.liveBroadcasts,
        label: "Finished live broadcasts",
        description: "Include live broadcasts once they have ended.",
        isOnByDefault: true,
      },
    ],
  },
};

/** Returns whether one of a source's options is on: as stored with the source, otherwise its default. */
export function isSourceOptionOn(
  source: { kindId: SourceKindId; options: Readonly<Record<string, boolean>> },
  optionId: string,
): boolean {
  const storedValue = source.options[optionId];
  if (storedValue !== undefined) {
    return storedValue;
  }
  const option = SOURCE_KINDS[source.kindId].options.find((candidate) => candidate.id === optionId);
  return option?.isOnByDefault ?? false;
}
