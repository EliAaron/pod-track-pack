import { fetchWebJson } from "../../network/web-requests";
import {
  readKolelChannel,
  readKolelVideo,
  readKolelVideoPage,
  type KolelChannel,
  type KolelVideo,
  type KolelVideoPage,
} from "./kolel-answers";

// Asks Kolel's data address, the one its own site reads from. It is open to everyone, without signing in.

const KOLEL_DATA_ORIGIN = "https://api.kolel.org";

/** The answer status of what Kolel doesn't have. */
const NOT_FOUND_STATUS = 404;

/** Fetches a channel's facts by its number. */
export async function fetchKolelChannel(
  channelId: string,
  signal: AbortSignal,
): Promise<KolelChannel> {
  return readKolelChannel(await fetchChannelAnswer(`/channels/${channelId}.json`, signal));
}

/** Fetches a channel's facts by the name in its address. */
export async function fetchKolelChannelByName(
  channelName: string,
  signal: AbortSignal,
): Promise<KolelChannel> {
  const path = `/channels/get_by_custom_link?custom_link=${encodeURIComponent(channelName)}`;
  return readKolelChannel(await fetchChannelAnswer(path, signal));
}

/** Fetches a part of a channel's list of videos, which goes from the last one added to the first. */
export async function fetchKolelVideoPage(
  channelId: string,
  part: { startIndex: number; count: number },
  signal: AbortSignal,
): Promise<KolelVideoPage> {
  const path = `/channels/${channelId}/videos.json?limit=${part.count}&offset=${part.startIndex}`;
  return readKolelVideoPage(await fetchWebJson(`${KOLEL_DATA_ORIGIN}${path}`, { signal }));
}

/** Fetches one video's facts by its number. */
export async function fetchKolelVideo(videoId: string, signal: AbortSignal): Promise<KolelVideo> {
  return readKolelVideo(
    await fetchAnswer(`/videos/${videoId}.json`, "This video isn't on Kolel.", signal),
  );
}

function fetchChannelAnswer(path: string, signal: AbortSignal): Promise<unknown> {
  return fetchAnswer(path, "This channel isn't on Kolel.", signal);
}

/** Fetches an answer; fails with the given reason where Kolel says that it has no such thing. */
function fetchAnswer(path: string, notFoundReason: string, signal: AbortSignal): Promise<unknown> {
  return fetchWebJson(`${KOLEL_DATA_ORIGIN}${path}`, {
    statusReasons: { [NOT_FOUND_STATUS]: notFoundReason },
    signal,
  });
}
