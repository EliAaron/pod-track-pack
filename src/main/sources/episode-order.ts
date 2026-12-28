import type { ListedEpisode } from "@shared/sources/listed-episode";

/** Returns the episodes latest first; those whose time is not known come last, in the order given. */
export function sortLatestFirst(episodes: readonly ListedEpisode[]): ListedEpisode[] {
  const timeOf = (episode: ListedEpisode) =>
    episode.publishedAt === null ? Number.NEGATIVE_INFINITY : Date.parse(episode.publishedAt);
  return [...episodes].sort((first, second) => {
    const firstTime = timeOf(first);
    const secondTime = timeOf(second);
    return firstTime === secondTime ? 0 : secondTime - firstTime;
  });
}
