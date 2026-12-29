import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { FeedVideo } from "./youtube-feed-videos";

// YouTube's lists give the titles of some channels translated. These functions work out which videos'
// original titles still have to be asked for, and put the original titles in place. The videos still
// without one are kept in the source's list state, so later requests ask for them again.

/** The key, in a source's list state, of the videos whose original titles are still to be had. */
const WAITING_VIDEOS_STATE_KEY = "videosWithoutOriginalTitle";

const VIDEO_ID_SEPARATOR = " ";

/** Episodes as known before a request, by id. */
type KnownEpisodes = ReadonlyMap<string, ListedEpisode>;

/** Video ids to their original titles. */
type TitlesById = ReadonlyMap<string, string>;

/**
 * Returns the known videos whose original titles are still to be had: those the list state names, or all
 * of them in a list made before the app asked for original titles.
 */
export function readWaitingVideoIds(
  listState: Readonly<Record<string, string>>,
  knownEpisodes: KnownEpisodes,
): string[] {
  const waitingVideos = listState[WAITING_VIDEOS_STATE_KEY];
  return waitingVideos === undefined
    ? [...knownEpisodes.keys()]
    : waitingVideos.split(VIDEO_ID_SEPARATOR).filter((videoId) => videoId !== "");
}

/** Makes the part of a list state that names the videos whose original titles are still to be had. */
export function createWaitingVideosState(
  waitingVideoIds: readonly string[],
): Record<string, string> {
  return { [WAITING_VIDEOS_STATE_KEY]: waitingVideoIds.join(VIDEO_ID_SEPARATOR) };
}

/**
 * Returns the original titles there already are: the feed's, otherwise the known episodes' own (but not of
 * those still waiting for theirs).
 */
export function collectOriginalTitles(
  knownEpisodes: KnownEpisodes,
  waitingVideoIds: readonly string[],
  feedVideos: ReadonlyMap<string, FeedVideo>,
): Map<string, string> {
  const originalTitles = new Map([...knownEpisodes].map(([id, episode]) => [id, episode.title]));
  for (const videoId of waitingVideoIds) {
    originalTitles.delete(videoId);
  }
  for (const [videoId, { title }] of feedVideos) {
    if (title !== null) {
      originalTitles.set(videoId, title);
    }
  }
  return originalTitles;
}

/** Returns the videos to ask the original titles of, each once: the listed ones first. */
export function findVideosToAskAbout(
  listedEpisodes: readonly ListedEpisode[],
  waitingVideoIds: readonly string[],
  originalTitles: TitlesById,
): string[] {
  const videoIds = new Set([...listedEpisodes.map((episode) => episode.id), ...waitingVideoIds]);
  return [...videoIds].filter((videoId) => !originalTitles.has(videoId));
}

/**
 * Returns the listed episodes with their original titles where there are, and with them the known episodes
 * whose titles the original ones change.
 */
export function applyOriginalTitles(
  listedEpisodes: readonly ListedEpisode[],
  knownEpisodes: KnownEpisodes,
  originalTitles: TitlesById,
): ListedEpisode[] {
  const listedIds = new Set(listedEpisodes.map((episode) => episode.id));
  const retitledKnownEpisodes = [...knownEpisodes.values()].filter(
    (episode) =>
      !listedIds.has(episode.id) &&
      (originalTitles.get(episode.id) ?? episode.title) !== episode.title,
  );
  return [...listedEpisodes, ...retitledKnownEpisodes].map((episode) => ({
    ...episode,
    title: originalTitles.get(episode.id) ?? episode.title,
  }));
}
