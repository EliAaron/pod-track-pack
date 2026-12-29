import { PlainFailure } from "../../failures/plain-failure";
import { readYoutubeLink, type YoutubeLink } from "./youtube-links";
import { lookUpVideo } from "./youtube-video-lookup";

/** Finds the channel a video is of. */
export async function findChannelOfVideo(
  videoId: string,
  signal: AbortSignal,
): Promise<Extract<YoutubeLink, { form: "channel" }>> {
  const channelAddress = (await lookUpVideo(videoId, signal))?.channelAddress ?? null;
  const channelLink = channelAddress === null ? null : readYoutubeLink(channelAddress);
  if (channelLink?.form !== "channel") {
    throw new PlainFailure(
      "YouTube doesn't tell which channel this video is of (it may be private, removed, or kept " +
        "from other sites). Paste the channel's link instead.",
    );
  }
  return channelLink;
}
