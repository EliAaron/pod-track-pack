import { isPlainObject } from "@shared/json/plain-object";
import { fetchWebText } from "../../network/web-requests";
import { parseJsonText, readTextField } from "./json-fields";
import { createVideoLookupLink } from "./youtube-links";

/**
 * How YouTube's lookup answers for a video it doesn't tell of: one that is private or removed, or that
 * its channel doesn't let other sites show.
 */
const UNTOLD_VIDEO_STATUSES = [400, 401, 403, 404];

/** What YouTube's lookup tells of a video; null for what its answer lacks. */
interface VideoLookup {
  /** The title as the channel wrote it, whatever language is asked for. */
  title: string | null;
  /** The address of the channel the video is of. */
  channelAddress: string | null;
}

/**
 * Asks YouTube's lookup for sites that show videos (oEmbed) about a video.
 *
 * @returns Null for a video that YouTube doesn't tell of.
 */
export async function lookUpVideo(
  videoId: string,
  signal: AbortSignal,
): Promise<VideoLookup | null> {
  const answer = await fetchWebText(createVideoLookupLink(videoId), {
    signal,
    acceptedStatuses: UNTOLD_VIDEO_STATUSES,
  });
  if (UNTOLD_VIDEO_STATUSES.includes(answer.status)) {
    return null;
  }
  const parsedAnswer = parseJsonText(answer.text);
  const video = isPlainObject(parsedAnswer) ? parsedAnswer : {};
  return {
    title: readTextField(video, "title"),
    channelAddress: readTextField(video, "author_url"),
  };
}
