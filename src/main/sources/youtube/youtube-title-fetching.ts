import { runLimited } from "../../async/run-limited";
import { isStoppedOnRequest, StoppedOnRequest } from "../../failures/plain-failure";
import { lookUpVideo } from "./youtube-video-lookup";

/** How many videos are asked about at the same time. */
const CONCURRENT_LOOKUP_COUNT = 6;

/** How many videos are asked about at most for one request; the others are left to the next ones. */
const LOOKUP_LIMIT = 500;

/** How many failures tell that asking about further videos is of no use now. */
const FAILURE_LIMIT = 5;

/** What asking for videos' original titles gave. */
interface FetchedTitles {
  /** The titles by the videos' ids; a video that YouTube doesn't tell of has none. */
  titles: Map<string, string>;
  /** The videos to ask about again: those not asked about yet, then those whose question failed. */
  unansweredVideoIds: string[];
}

/** Asks YouTube for videos' original titles, a small request for each. A failure fails nothing. */
export async function fetchOriginalTitles(
  videoIds: readonly string[],
  signal: AbortSignal,
): Promise<FetchedTitles> {
  const titles = new Map<string, string>();
  const unaskedVideoIds = new Set(videoIds);
  const failedVideoIds: string[] = [];
  await runLimited(videoIds.slice(0, LOOKUP_LIMIT), CONCURRENT_LOOKUP_COUNT, async (videoId) => {
    if (signal.aborted || failedVideoIds.length >= FAILURE_LIMIT) {
      return;
    }
    unaskedVideoIds.delete(videoId);
    const title = await askForTitle(videoId, signal);
    if (title === undefined) {
      failedVideoIds.push(videoId);
    } else if (title !== null) {
      titles.set(videoId, title);
    }
  });
  if (signal.aborted) {
    throw new StoppedOnRequest();
  }
  return { titles, unansweredVideoIds: [...unaskedVideoIds, ...failedVideoIds] };
}

/** Returns a video's original title; null when YouTube doesn't tell of it, undefined when asking failed. */
async function askForTitle(
  videoId: string,
  signal: AbortSignal,
): Promise<string | null | undefined> {
  try {
    const video = await lookUpVideo(videoId, signal);
    return video === null ? null : (video.title ?? undefined);
  } catch (error) {
    if (!isStoppedOnRequest(error)) {
      console.warn(`The original title of the YouTube video ${videoId} could not be had.`, error);
    }
    return undefined;
  }
}
