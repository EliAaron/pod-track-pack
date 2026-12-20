import { isPlainObject } from "@shared/json/plain-object";
import { PlainFailure } from "../../failures/plain-failure";
import { fetchWebText } from "../../network/web-requests";
import { parseJsonText, readTextField } from "./json-fields";
import { createVideoOwnerLookupLink, readYoutubeLink, type YoutubeLink } from "./youtube-links";

/**
 * How YouTube's lookup answers for a video it doesn't tell of: one that is private or removed, or that
 * its channel doesn't let other sites show.
 */
const UNTOLD_VIDEO_STATUSES = [400, 401, 403, 404];

/** Finds the channel a video is of, through YouTube's lookup for sites that show videos (oEmbed). */
export async function findChannelOfVideo(
  videoId: string,
  signal: AbortSignal,
): Promise<Extract<YoutubeLink, { form: "channel" }>> {
  const answer = await fetchWebText(createVideoOwnerLookupLink(videoId), {
    signal,
    acceptedStatuses: UNTOLD_VIDEO_STATUSES,
  });
  const owner = answer.status === 200 ? parseJsonText(answer.text) : undefined;
  const channelAddress = isPlainObject(owner) ? readTextField(owner, "author_url") : null;
  const channelLink = channelAddress === null ? null : readYoutubeLink(channelAddress);
  if (channelLink?.form !== "channel") {
    throw new PlainFailure(
      "YouTube doesn't tell which channel this video is of (it may be private, removed, or kept " +
        "from other sites). Paste the channel's link instead.",
    );
  }
  return channelLink;
}
