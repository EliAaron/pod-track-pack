import type { SourceEpisode } from "@shared/episodes/episode";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { EpisodeListing } from "../sources/source-kind";

/**
 * Makes a source's new list from the one known so far and what a request listed.
 *
 * @param knownEpisodes The list so far, latest first; null when the source was never listed (its first
 *   listing gives what was out already, so none of it counts as just found).
 * @param listing What the source's kind listed.
 * @param range What was asked for: the source's latest, or older ones than the known.
 * @param foundAt The time (ISO) the listing was made: when its newly found latest episodes were found.
 */
export function mergeListing(
  knownEpisodes: readonly SourceEpisode[] | null,
  listing: Pick<EpisodeListing, "episodes" | "coverage">,
  range: "latest" | "older",
  foundAt: string,
): SourceEpisode[] {
  if (listing.coverage === "unchanged") {
    return [...(knownEpisodes ?? [])];
  }
  const knownById = new Map((knownEpisodes ?? []).map((episode) => [episode.id, episode]));
  const newFoundAt = knownEpisodes !== null && range === "latest" ? foundAt : null;
  const listedById = new Map<string, SourceEpisode>();
  for (const listed of listing.episodes) {
    // A source that lists an id twice keeps its first entry
    if (!listedById.has(listed.id)) {
      listedById.set(listed.id, mergeEpisode(knownById.get(listed.id), listed, newFoundAt));
    }
  }
  if (listing.coverage === "all") {
    return [...listedById.values()];
  }
  const newEpisodes = [...listedById.values()].filter((episode) => !knownById.has(episode.id));
  const refreshedKnown = (knownEpisodes ?? []).map(
    (episode) => listedById.get(episode.id) ?? episode,
  );
  return range === "latest"
    ? [...newEpisodes, ...refreshedKnown]
    : [...refreshedKnown, ...newEpisodes];
}

/**
 * Makes an episode's kept entry from what was just listed: the listed values, but an exact time already
 * known is not given up for a rough or missing one, and when it was found stays as it was.
 */
function mergeEpisode(
  known: SourceEpisode | undefined,
  listed: ListedEpisode,
  newFoundAt: string | null,
): SourceEpisode {
  if (!known) {
    return { ...listed, foundAt: newFoundAt };
  }
  const isKnownTimeBetter =
    known.publishedAt !== null &&
    !known.isPublishedAtApproximate &&
    (listed.publishedAt === null || listed.isPublishedAtApproximate);
  return {
    ...listed,
    publishedAt: isKnownTimeBetter ? known.publishedAt : listed.publishedAt,
    isPublishedAtApproximate: isKnownTimeBetter ? false : listed.isPublishedAtApproximate,
    foundAt: known.foundAt,
  };
}
