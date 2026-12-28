import { decodeAddressText } from "../../network/address-text";

/** A Kolel link, read: of a channel, by its number or by the name in its address, or of one video. */
export type KolelLink =
  | { form: "channel"; link: string; channelId: string }
  | { form: "namedChannel"; link: string; channelName: string }
  | { form: "video"; link: string; videoId: string };

const KOLEL_ORIGIN = "https://www.kolel.org";

const KOLEL_HOSTS = new Set(["kolel.org", "www.kolel.org"]);

const CHANNEL_PATH_PATTERN = /^\/channel\/([^/]+)\/?$/;

const VIDEO_PATH_PATTERN = /^\/videos\/(\d+)\/?$/;

/** Reads a Kolel link of a channel or of a video; null for any other link. */
export function readKolelLink(link: string): KolelLink | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const { hostname, pathname } = new URL(link);
  if (!KOLEL_HOSTS.has(hostname.toLowerCase())) {
    return null;
  }
  const videoId = VIDEO_PATH_PATTERN.exec(pathname)?.[1];
  if (videoId !== undefined) {
    return { form: "video", link: createKolelVideoLink(videoId), videoId };
  }
  const channel = CHANNEL_PATH_PATTERN.exec(pathname)?.[1];
  return channel === undefined ? null : readChannelLink(channel);
}

/** Returns a channel's link by its number, which stays the same when the channel changes its name. */
export function createKolelChannelLink(channelId: string): string {
  return `${KOLEL_ORIGIN}/channel/${channelId}`;
}

/** Returns the link of a video's page. */
export function createKolelVideoLink(videoId: string): string {
  return `${KOLEL_ORIGIN}/videos/${videoId}`;
}

function readChannelLink(channel: string): KolelLink {
  return /^\d+$/.test(channel)
    ? { form: "channel", link: createKolelChannelLink(channel), channelId: channel }
    : {
        form: "namedChannel",
        link: createKolelChannelLink(channel),
        channelName: decodeAddressText(channel),
      };
}
