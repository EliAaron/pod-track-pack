import { APPLE_PODCASTS_KIND } from "./apple-podcasts-kind-description";
import { KOLEL_KIND } from "./kolel-kind-description";
import { PODCAST_ADDICT_KIND } from "./podcast-addict-kind-description";
import { PODCAST_FEED_KIND } from "./podcast-feed-kind-description";
import { YOUTUBE_KIND } from "./youtube-kind-description";

/**
 * Every kind of source the app reads episodes from, by its id, in the order the pages name them. A new
 * kind is added here, and to `createSourceKinds` in the main process.
 */
export const SOURCE_KINDS = {
  youtube: YOUTUBE_KIND,
  applePodcasts: APPLE_PODCASTS_KIND,
  podcastAddict: PODCAST_ADDICT_KIND,
  kolel: KOLEL_KIND,
  podcastFeed: PODCAST_FEED_KIND,
};

/** The id of a kind of source. It is kept with the user's sources, so it never changes. */
export type SourceKindId = keyof typeof SOURCE_KINDS;

/** The ids of the kinds of source. (Cast: `Object.keys` gives plain texts.) */
export const SOURCE_KIND_IDS = Object.keys(SOURCE_KINDS) as SourceKindId[];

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
