import { z } from "zod";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { PlainFailure } from "../../failures/plain-failure";
import { createKolelVideoLink } from "./kolel-links";

// Reads the answers of Kolel's data address (JSON, with Kolel's own field names). An answer that doesn't
// have what the app needs fails plainly, so a change on Kolel's side never looks like an empty channel.

/** A Kolel channel. */
export interface KolelChannel {
  id: string;
  name: string;
  pictureUrl: string | null;
}

/** One part of a channel's list of videos. */
export interface KolelVideoPage {
  /** The part's videos that everyone can watch, as episodes. */
  episodes: ListedEpisode[];
  /** How many videos the part has, with those left out of `episodes`. */
  listedCount: number;
  /** How many videos the whole channel has. */
  totalCount: number;
}

/** One video, with its channel. */
export interface KolelVideo {
  episode: ListedEpisode;
  channel: KolelChannel;
  pictureUrl: string | null;
  /** The video file's size; null when Kolel doesn't state it. */
  fileSizeBytes: number | null;
}

/** Kolel's name for YouTube, among the places it has videos from. */
const YOUTUBE_PLATFORM = "youtube";

const YOUTUBE_VIDEO_ID_PATTERN = /^[\w-]{11}$/;

/** What the id of a video that has no YouTube id starts with. */
const OWN_ID_START = "kolel-";

const optionalText = z.string().trim().min(1).nullable().catch(null);

const optionalCount = z.number().positive().nullable().catch(null);

const optionalFlag = z.boolean().catch(false);

const channelSchema = z
  .object({ id: z.number().int(), name: z.string().trim().min(1), image: optionalText })
  .transform(({ id, name, image }): KolelChannel => ({ id: String(id), name, pictureUrl: image }));

/* eslint-disable @typescript-eslint/naming-convention -- Kolel's own names */
const videoSchema = z.object({
  id: z.number().int(),
  title: z.string().trim().min(1),
  video_url: z.url({ protocol: /^https?$/ }),
  publish_time: optionalText,
  duration: optionalCount,
  size_in_byte: optionalCount,
  thumb_url: optionalText,
  platform: optionalText,
  external_id: optionalText,
  hidden: optionalFlag,
  anonymous_hidden: optionalFlag,
  deleted: optionalFlag,
});
/* eslint-enable @typescript-eslint/naming-convention */

type VideoAnswer = z.output<typeof videoSchema>;

const channelAnswerSchema = z.object({ channels: channelSchema });

const videoPageAnswerSchema = z.object({
  videos: z.array(z.unknown()),
  total: z.number().int().nonnegative(),
});

const videoAnswerSchema = z.object({ video: videoSchema.extend({ channel: channelSchema }) });

/** Reads the answer that describes a channel. */
export function readKolelChannel(answer: unknown): KolelChannel {
  return readAnswer(channelAnswerSchema, answer).channels;
}

/**
 * Reads the answer that lists a part of a channel's videos. A single video that can't be read is left
 * out; where none of them can, the answer has changed.
 */
export function readKolelVideoPage(answer: unknown): KolelVideoPage {
  const { videos, total } = readAnswer(videoPageAnswerSchema, answer);
  const readableVideos = videos.flatMap((video) => {
    const result = videoSchema.safeParse(video);
    return result.success ? [result.data] : [];
  });
  if (videos.length > 0 && readableVideos.length === 0) {
    throw createChangedAnswerFailure();
  }
  return {
    episodes: readableVideos.filter(isPublic).map(toEpisode),
    listedCount: videos.length,
    totalCount: total,
  };
}

/** Reads the answer that describes one video. */
export function readKolelVideo(answer: unknown): KolelVideo {
  const { video } = readAnswer(videoAnswerSchema, answer);
  return {
    episode: toEpisode(video),
    channel: video.channel,
    pictureUrl: video.thumb_url,
    fileSizeBytes: video.size_in_byte,
  };
}

function readAnswer<TSchema extends z.ZodType>(
  schema: TSchema,
  answer: unknown,
): z.output<TSchema> {
  const result = schema.safeParse(answer);
  if (!result.success) {
    throw createChangedAnswerFailure(result.error);
  }
  return result.data;
}

function createChangedAnswerFailure(cause?: unknown): PlainFailure {
  return new PlainFailure("Kolel's site has changed. PodTrackPack needs an update to read it.", {
    cause,
  });
}

function isPublic(video: VideoAnswer): boolean {
  return !video.hidden && !video.anonymous_hidden && !video.deleted;
}

function toEpisode(video: VideoAnswer): ListedEpisode {
  return {
    id: getEpisodeId(video),
    title: video.title,
    publishedAt: readPublishTime(video.publish_time),
    isPublishedAtApproximate: false,
    lengthSeconds: video.duration,
    // The stated size is the whole video's, not its sound's
    sizeBytes: null,
    mediaUrl: video.video_url,
    pageUrl: createKolelVideoLink(String(video.id)),
    // Kolel doesn't tell Shorts and broadcasts from other videos
    form: "regular",
  };
}

/** Returns a video's YouTube id where it is a copy from there, otherwise an id made of Kolel's own. */
function getEpisodeId({ id, platform, external_id: externalId }: VideoAnswer): string {
  return platform === YOUTUBE_PLATFORM &&
    externalId !== null &&
    YOUTUBE_VIDEO_ID_PATTERN.test(externalId)
    ? externalId
    : `${OWN_ID_START}${id}`;
}

/**
 * Returns when a video came out (ISO time). Of a copy from YouTube Kolel states the day alone, as its
 * midnight in UTC; the day's noon is given for it, which is on that day in nearly every time zone.
 */
function readPublishTime(publishTime: string | null): string | null {
  const milliseconds = Date.parse(publishTime ?? "");
  if (Number.isNaN(milliseconds)) {
    return null;
  }
  const time = new Date(milliseconds).toISOString();
  return time.replace("T00:00:00.000Z", "T12:00:00.000Z");
}
