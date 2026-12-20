/** A YouTube link, read: of a channel, a playlist, or one video. `link` is its tidy form. */
export type YoutubeLink =
  | { form: "channel"; link: string }
  | { form: "playlist"; link: string; playlistId: string }
  | { form: "video"; link: string; videoId: string };

const YOUTUBE_ORIGIN = "https://www.youtube.com";

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
]);

/** The host of YouTube's short links, whose path is a video's id. */
const SHORT_LINK_HOSTS = new Set(["youtu.be", "www.youtu.be"]);

const VIDEO_ID_PATTERN = /^[\w-]{11}$/;

const PLAYLIST_ID_PATTERN = /^[\w-]{10,}$/;

/** The paths that name one video by its id: a Short, a broadcast, an embedded player. */
const VIDEO_PATH_PATTERN = /^\/(?:shorts|live|embed|v)\/([\w-]{11})(?:\/|$)/;

/**
 * A channel's path, with or without one of its tabs after it: its handle ("@name"), its id
 * ("channel/UC..."), or one of its older names ("c/name", "user/name").
 */
const CHANNEL_PATH_PATTERN = /^\/(@[^/]+|(?:channel|c|user)\/[^/]+)(?:\/|$)/;

/** Reads a YouTube link of a channel, a playlist, or a video; null for any other link. */
export function readYoutubeLink(link: string): YoutubeLink | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const address = new URL(link);
  const host = address.hostname.toLowerCase();
  if (SHORT_LINK_HOSTS.has(host)) {
    return createVideoLinkOrNull(address.pathname.slice(1).split("/")[0]);
  }
  if (!YOUTUBE_HOSTS.has(host)) {
    return null;
  }
  return readVideoLink(address) ?? readPlaylistLink(address) ?? readChannelLink(address);
}

/** Returns the link of a video's page. */
export function createVideoPageLink(videoId: string): string {
  return `${YOUTUBE_ORIGIN}/watch?v=${videoId}`;
}

/**
 * Returns the address yt-dlp asks YouTube for a video's page by: the page's own, with what tells YouTube
 * to skip its notices before a video.
 */
export function createVideoPageRequestLink(videoId: string): string {
  return `${createVideoPageLink(videoId)}&bpctr=9999999999&has_verified=1`;
}

/** Returns a playlist's link by its id. */
export function createPlaylistLink(playlistId: string): string {
  return `${YOUTUBE_ORIGIN}/playlist?list=${playlistId}`;
}

/** Returns a channel's link by its id, which stays the same when the channel changes its handle. */
export function createChannelLinkById(channelId: string): string {
  return `${YOUTUBE_ORIGIN}/channel/${channelId}`;
}

/** Returns the link of one of a channel's tabs, e.g. its videos. */
export function createChannelTabLink(channelLink: string, tabName: string): string {
  return `${channelLink.replace(/\/+$/, "")}/${tabName}`;
}

/**
 * Returns the address of YouTube's own feed of a playlist's first 15 videos, which gives their exact
 * times. Each of a channel's tabs has such a playlist too, of its uploads of that form, newest first.
 */
export function createPlaylistFeedLink(playlistId: string): string {
  return `${YOUTUBE_ORIGIN}/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
}

/** Returns the address that tells, as JSON, which channel a video is of (YouTube's oEmbed). */
export function createVideoOwnerLookupLink(videoId: string): string {
  return `${YOUTUBE_ORIGIN}/oembed?url=${encodeURIComponent(createVideoPageLink(videoId))}&format=json`;
}

function readVideoLink(address: URL): YoutubeLink | null {
  const pathVideoId = VIDEO_PATH_PATTERN.exec(address.pathname)?.[1];
  const isWatchPage = /^\/watch\/?$/.test(address.pathname);
  return createVideoLinkOrNull(
    pathVideoId ?? (isWatchPage ? address.searchParams.get("v") : null) ?? undefined,
  );
}

function createVideoLinkOrNull(videoId: string | undefined): YoutubeLink | null {
  return videoId !== undefined && VIDEO_ID_PATTERN.test(videoId)
    ? { form: "video", link: createVideoPageLink(videoId), videoId }
    : null;
}

function readPlaylistLink(address: URL): YoutubeLink | null {
  const playlistId = address.searchParams.get("list");
  const isPlaylistPage = /^\/playlist\/?$/.test(address.pathname);
  return isPlaylistPage && playlistId !== null && PLAYLIST_ID_PATTERN.test(playlistId)
    ? { form: "playlist", link: createPlaylistLink(playlistId), playlistId }
    : null;
}

function readChannelLink(address: URL): YoutubeLink | null {
  const channelPath = CHANNEL_PATH_PATTERN.exec(address.pathname)?.[1];
  return channelPath === undefined
    ? null
    : { form: "channel", link: `${YOUTUBE_ORIGIN}/${decodePathText(channelPath)}` };
}

/** Returns a path's text as people read it (e.g. a Hebrew handle), or as it is when it can't be decoded. */
function decodePathText(pathText: string): string {
  try {
    return decodeURIComponent(pathText);
  } catch {
    return pathText;
  }
}
